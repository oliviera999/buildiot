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
 * Tout état lu (stockage, autre onglet, serveur) passe par normaliser() : la page ne casse pas
 * sur un état incomplet ou abîmé.
 *
 * Avancement.bilan(d, etat) : le compteur et la règle du verrou, écrits une seule fois.
 * Fonction pure (ne lit ni le stockage ni la page).
 *   d    : données d'un profil, même forme que « donnees-souder » (src/_data/modele.js) :
 *          { quantite, etapes: [{ n, lots: [{ refs }] }], pieces: { ref: … }, alimFixe: [refs],
 *            entree: { defaut_alim: [refs], options: [{ id, alim: [refs] }] },
 *            controles: [{ id, cases: […], sousTension }],
 *            points: [{ id, statut, bloque_mise_sous_tension, question }] }
 *   etat : état d'une carte (ci-dessus), même incomplet.
 * Rend :
 *   fait             nombre de pièces du profil posées (une référence inconnue ne compte pas)
 *   total            nombre de pièces du profil
 *   prochaine        première pièce ni posée ni « pas reçue », dans l'ordre des étapes (ou null)
 *   alimRefs         pièces d'alimentation : liste fixe + entrée choisie au départ
 *   alimManquantes   pièces d'alimentation pas encore posées
 *   controlesAFaire  identifiants des contrôles carte débranchée (C1 à C7) incomplets
 *   pointsBloquants  points non décidés qui bloquent la mise sous tension
 *   verrouOuvert     vrai quand les trois listes ci-dessus sont vides
 * Le mode Souder (souder.js) s'en sert ; la vue enseignant (compte.js) doit l'adopter : il lui
 * suffit de recevoir les données des profils sous cette même forme.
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
      let cles = [];
      try {
        for (let i = 0; i < localStorage.length; i++) cles.push(localStorage.key(i));
      } catch (e) {
        cles = []; // stockage indisponible : liste vide
      }
      for (const k of cles) {
        if (!k || !k.startsWith(PREFIXE)) continue;
        // Une entrée illisible ne fait pas perdre les autres cartes : on la saute, elle seule.
        try {
          const reste = k.slice(PREFIXE.length);
          const i = reste.indexOf(':');
          if (i < 1) continue;
          const e = normaliser(JSON.parse(localStorage.getItem(k) || 'null'), reste.slice(0, i), reste.slice(i + 1));
          if (e) out.push(e);
        } catch (e) {
          /* valeur illisible : ignorée */
        }
      }
      return out.sort((a, b) => b.maj.localeCompare(a.maj));
    },
  };

  // Remet un état dans la forme attendue, sans rien inventer : listes de références sans doublon,
  // « pas reçues » privées de ce qui est posé, cases en vrai ou faux. Les champs inconnus sont gardés.
  // profil et carte servent seulement quand l'état ne les porte pas. Rend null si ce n'est pas un état.
  function normaliser(e, profil, carte) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
    const p = typeof e.profil === 'string' && e.profil ? e.profil : profil;
    const c = e.carte != null && e.carte !== '' ? e.carte : carte;
    if (!p || c == null || c === '') return null;
    const refs = (t) => [...new Set((Array.isArray(t) ? t : []).filter((r) => typeof r === 'string' && r))];
    const posees = refs(e.posees);
    const controles = {};
    if (e.controles && typeof e.controles === 'object' && !Array.isArray(e.controles)) {
      for (const [k, v] of Object.entries(e.controles)) controles[k] = !!v;
    }
    return Object.assign({}, e, {
      v: 1,
      profil: p,
      carte: String(c),
      depart: !!e.depart,
      entree: typeof e.entree === 'string' && e.entree ? e.entree : null,
      posees,
      pasRecues: refs(e.pasRecues).filter((r) => !posees.includes(r)),
      controles,
      maj: typeof e.maj === 'string' && e.maj ? e.maj : new Date(0).toISOString(),
    });
  }

  function bilan(d, etat) {
    const e = etat || {};
    const posees = new Set(Array.isArray(e.posees) ? e.posees : []);
    const pasRecues = new Set(Array.isArray(e.pasRecues) ? e.pasRecues : []);
    const controles = e.controles && typeof e.controles === 'object' ? e.controles : {};
    const refs = d.etapes.flatMap((x) => x.lots.flatMap((l) => l.refs));
    // Pièces d'alimentation : la liste fixe, plus l'entrée choisie (à défaut de choix, toutes les entrées possibles).
    const option = (d.entree.options || []).find((o) => o.id === e.entree);
    const entree = option ? option.alim : d.entree.defaut_alim || [];
    const alimRefs = [...d.alimFixe, ...entree.filter((r) => d.pieces[r])];
    const alimManquantes = alimRefs.filter((r) => !posees.has(r));
    const fait = (c) => c.cases.length > 0 && c.cases.every((_, i) => !!controles[`${c.id}.${i}`]);
    const controlesAFaire = d.controles.filter((c) => !c.sousTension && !fait(c)).map((c) => c.id);
    const pointsBloquants = d.points.filter((x) => x.statut !== 'decide' && x.bloque_mise_sous_tension);
    return {
      fait: refs.filter((r) => posees.has(r)).length,
      total: d.quantite || refs.length,
      prochaine: refs.find((r) => !posees.has(r) && !pasRecues.has(r)) || null,
      alimRefs,
      alimManquantes,
      controlesAFaire,
      pointsBloquants,
      verrouOuvert: !alimManquantes.length && !controlesAFaire.length && !pointsBloquants.length,
    };
  }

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
    etat = normaliser(etat);
    if (!etat) return;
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
      const e = normaliser(JSON.parse(ev.newValue), courante.profil, courante.carte);
      if (e) window.dispatchEvent(new CustomEvent('avancement:maj', { detail: e }));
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
      // L'état gardé est remis en forme ; il porte le profil et le numéro de la clé sous laquelle il est rangé.
      const garde = normaliser(this.stockage.lire(profil, carte), profil, carte);
      if (garde) return Object.assign(garde, { profil, carte: String(carte) });
      // Carte jamais enregistrée ici : l'état vide porte une date nulle, pour qu'un état venu du
      // serveur (« avancement:maj ») l'emporte toujours. Le premier geste lui donne sa vraie date.
      return Object.assign(nouvel(profil, carte), { maj: new Date(0).toISOString() });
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
    normaliser,
    bilan,
  };
})();
