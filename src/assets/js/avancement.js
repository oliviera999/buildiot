/* Module d'avancement : une seule interface, quel que soit le stockage.
 * D'abord le navigateur (localStorage), rangé par carte : l'API reste synchrone et le site
 * marche sans connexion. Une fois connecté par ForêtMap (compte.js, J4), l'état de la carte
 * ouverte se synchronise en arrière-plan avec l'API d'avancement de ForêtMap :
 *   - à l'ouverture d'une carte (et à la connexion), on récupère l'état du serveur ;
 *   - après chaque enregistrement, on l'envoie, après 1,5 s sans nouveau geste ;
 *   - « dernier écrit gagne » sur maj : un état plus récent venu du serveur ou d'un autre
 *     onglet remplace l'état local, et l'évènement « avancement:maj » prévient la page ;
 *   - appareil en avance sur l'heure : ForêtMap refuse, « avancement:alerte » dit quoi faire.
 *
 * État d'une carte — aucun nom, aucun identifiant de personne :
 *   { v: 1, profil, carte, depart: bool, entree: id | null,
 *     posees: [refs], pasRecues: [refs], controles: { "C1.0": true, … }, maj: ISO }
 */
(function () {
  const PREFIXE = 'buildiot:v1:';
  const cle = (profil, carte) => `${PREFIXE}${profil}:${carte}`;
  const DELAI_ENVOI = 1500;

  const local = {
    lire(profil, carte) {
      try {
        return JSON.parse(localStorage.getItem(cle(profil, carte)) || 'null');
      } catch (e) {
        return null;
      }
    },
    ecrire(etat) {
      try {
        localStorage.setItem(cle(etat.profil, etat.carte), JSON.stringify(etat));
        return true;
      } catch (e) {
        return false;
      }
    },
    lister() {
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PREFIXE)) {
            const e = JSON.parse(localStorage.getItem(k) || 'null');
            if (e && e.profil) out.push(e);
          }
        }
      } catch (e) {
        /* stockage indisponible : liste vide */
      }
      return out.sort((a, b) => (b.maj || '').localeCompare(a.maj || ''));
    },
  };

  const nouvel = (profil, carte) => ({
    v: 1,
    profil,
    carte: String(carte),
    depart: false,
    entree: null,
    posees: [],
    pasRecues: [],
    controles: {},
    maj: new Date().toISOString(),
  });

  // ---------- synchronisation (facultative) ----------
  const copie = (e) => JSON.parse(JSON.stringify(e));
  const plusRecent = (a, b) => !!a && (!b || (a.maj || '') > (b.maj || ''));
  const compte = () => (window.CompteForetmap && window.CompteForetmap.connecte ? window.CompteForetmap : null);
  const chemin = (profil, carte) => `/api/buildiot/avancement/${encodeURIComponent(profil)}/${encodeURIComponent(carte)}`;
  let courante = null; // { profil, carte } de la carte ouverte
  let enAttente = null; // dernier état à envoyer
  let minuteur = null;

  function signaler(etat) {
    if (window.CompteForetmap) window.CompteForetmap.signalerSync(etat);
    if (etat === 'ok') alerter('');
  }
  // Problème que l'élève peut régler : la page l'affiche (évènement « avancement:alerte »)
  // jusqu'au prochain échange réussi. Texte vide : plus rien à dire.
  function alerter(texte) {
    window.dispatchEvent(new CustomEvent('avancement:alerte', { detail: texte }));
  }
  // ForêtMap refuse (400) un maj en avance de plus de 2 minutes sur son horloge : l'état d'un
  // appareil mal réglé effacerait sinon celui des autres. Si l'appareil est à l'heure, c'est que
  // l'état gardé ici porte encore l'ancienne date : le prochain geste lui en donne une juste.
  async function alerterHeure(r, etat) {
    if (r.status !== 400) return;
    const corps = await r.json().catch(() => null);
    if (!/horloge/i.test((corps && corps.error) || '')) return;
    alerter(
      Date.parse(etat.maj) > Date.now() + 60000
        ? "L'heure est réglée : note ta prochaine étape et ton avancement partira."
        : "L'heure de cet appareil est en avance : ton avancement reste ici, il n'est pas envoyé. Règle l'heure, puis continue."
    );
  }
  // Un état plus récent arrive d'ailleurs : on le range, puis on prévient la page.
  function adopter(etat) {
    if (!etat || !etat.profil || etat.carte == null) return;
    if (!plusRecent(etat, local.lire(etat.profil, etat.carte))) return;
    local.ecrire(etat);
    window.dispatchEvent(new CustomEvent('avancement:maj', { detail: copie(etat) }));
  }

  async function envoyer(options = {}) {
    clearTimeout(minuteur);
    minuteur = null;
    const c = compte();
    const etat = enAttente;
    if (!c || !etat) return;
    enAttente = null;
    signaler('attente');
    try {
      const r = await c.requete(chemin(etat.profil, etat.carte), {
        method: 'PUT',
        body: JSON.stringify({ etat }),
        keepalive: !!options.keepalive,
      });
      if (!r) throw new Error('non connecté');
      if (r.status === 409) {
        adopter((await r.json()).etat);
        signaler('ok');
      } else if (r.ok) {
        signaler('ok');
      } else if (r.status >= 500 || r.status === 429) {
        throw new Error(`HTTP ${r.status}`);
      } else {
        signaler('erreur'); // refus définitif (état invalide) : on n'insiste pas
        await alerterHeure(r, etat);
      }
    } catch (e) {
      // Hors ligne ou serveur indisponible : on renverra au prochain geste ou au retour du réseau.
      if (!enAttente) enAttente = etat;
      signaler('erreur');
    }
  }

  function programmer(etat) {
    if (!compte()) return;
    enAttente = copie(etat);
    clearTimeout(minuteur);
    minuteur = setTimeout(envoyer, DELAI_ENVOI);
  }

  // Récupère l'état du serveur pour la carte ouverte ; envoie l'état local s'il est plus récent.
  async function recuperer() {
    const c = compte();
    if (!c || !courante) return;
    const { profil, carte } = courante;
    try {
      const r = await c.requete(chemin(profil, carte));
      if (!r || !r.ok) throw new Error('lecture impossible');
      const distant = (await r.json()).etat;
      const ici = local.lire(profil, carte);
      if (plusRecent(distant, ici)) {
        adopter(distant);
        signaler('ok');
      } else if (ici && plusRecent(ici, distant)) {
        programmer(ici);
        await envoyer();
      } else {
        signaler('ok');
      }
    } catch (e) {
      signaler('erreur');
    }
  }

  window.addEventListener('compte:change', (ev) => {
    if (ev.detail && ev.detail.connecte) recuperer();
    else alerter(''); // déconnecté : plus d'envoi, plus d'alerte
  });
  window.addEventListener('online', () => {
    if (enAttente) envoyer();
    else recuperer();
  });
  // Quitter la page : on envoie tout de suite ce qui attend.
  window.addEventListener('pagehide', () => {
    if (enAttente) envoyer({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && enAttente) envoyer({ keepalive: true });
  });
  // Autre onglet du même navigateur : même règle, le plus récent l'emporte.
  window.addEventListener('storage', (ev) => {
    if (!courante || ev.key !== cle(courante.profil, courante.carte) || !ev.newValue) return;
    try {
      const e = JSON.parse(ev.newValue);
      window.dispatchEvent(new CustomEvent('avancement:maj', { detail: e }));
    } catch (e) {
      /* valeur illisible : ignorée */
    }
  });

  window.Avancement = {
    stockage: local,
    disponible() {
      try {
        localStorage.setItem(PREFIXE + 'test', '1');
        localStorage.removeItem(PREFIXE + 'test');
        return true;
      } catch (e) {
        return false;
      }
    },
    charger(profil, carte) {
      courante = { profil, carte: String(carte) };
      alerter('');
      recuperer();
      const garde = this.stockage.lire(profil, carte);
      // Carte jamais enregistrée ici : l'état vide porte une date nulle, pour qu'un état venu du
      // serveur (« avancement:maj ») l'emporte toujours. Le premier geste lui donne sa vraie date.
      return Object.assign(nouvel(profil, carte), garde ? {} : { maj: new Date(0).toISOString() }, garde || {});
    },
    enregistrer(etat) {
      etat.maj = new Date().toISOString();
      const ok = this.stockage.ecrire(etat);
      programmer(etat);
      return ok;
    },
    lister() {
      return this.stockage.lister();
    },
  };
})();
