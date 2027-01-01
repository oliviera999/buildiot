/* Module d'avancement : une seule interface, quel que soit le stockage.
 * D'abord le navigateur (localStorage), rangé par carte : l'API reste synchrone et le site
 * marche sans connexion. Une fois connecté par ForêtMap (compte.js, J4), l'état de la carte
 * ouverte se synchronise en arrière-plan avec l'API d'avancement de ForêtMap.
 *
 * Protocole de synchronisation (référence écrite) : « fusion à trois états ».
 *   - Trois états par carte : « ici » (ce navigateur, clé buildiot:v1:<profil>:<carte>),
 *     « distant » (ce que rend le serveur) et « base », la copie du dernier état que ce
 *     navigateur sait commun avec le serveur (clé à part buildiot:sync:v1:<profil>:<carte>,
 *     jamais lue par lister()).
 *   - Un échange = lire le serveur, fusionner, ranger, renvoyer si le serveur n'a pas tout.
 *     Jamais d'écriture sans lecture juste avant : un appareil en retard d'information
 *     n'efface plus ce qu'un autre a envoyé. La décision se prend sur le contenu, jamais sur
 *     l'heure : une horloge en retard ne fait plus perdre un geste.
 *   - fusionner(base, ici, distant), fonction pure :
 *       pièces posées, pièces pas reçues : tout ce qu'un des deux côtés a, moins ce que l'un
 *         des deux a retiré depuis la base (« Annuler » sur un appareil retire donc la pièce
 *         sur l'autre) ; sans base : la réunion des deux ;
 *       contrôles : case par case, la valeur du côté qui a changé depuis la base ;
 *       depart : vrai si l'un des deux ; entree : le côté qui a changé (les deux : le serveur) ;
 *       pasRecues est privé de ce qui est posé ; maj est postérieur aux deux (le serveur
 *       l'accepte, et la page l'adopte).
 *   - Quand : à l'ouverture d'une carte, à la connexion, au retour du réseau, au retour de
 *     l'onglet au premier plan, et 1,5 s après chaque geste. En quittant la page, ce qui attend
 *     part tout de suite (lecture puis écriture). Si la page disparaît avant la fin, l'état reste
 *     ici : la page suivante du site reprend l'envoi (mémoire d'onglet buildiot:sync:attente,
 *     lue par compte.js qui charge alors ce fichier), sinon la prochaine ouverture de la carte.
 *   - Le serveur refuse par 409 un état pas plus récent que le sien : on fusionne avec l'état
 *     qu'il rend et on renvoie (3 fois au plus).
 *   - Échec (réseau, serveur) : l'état reste ici ; nouveaux essais après 5 s, 15 s, puis chaque
 *     minute ; au deuxième échec de suite, « avancement:alerte » le dit à l'élève.
 *   - Appareil en avance sur l'heure : ForêtMap refuse (400), « avancement:alerte » dit quoi faire.
 *   - Un état du serveur n'est accepté que s'il a la bonne forme et s'il est bien celui de la
 *     carte demandée ; sinon rien ne change ici.
 *   - Quand la fusion apporte quelque chose d'ailleurs, l'état est rangé puis l'évènement
 *     « avancement:maj » le donne à la page, qui doit l'adopter (sinon son prochain
 *     enregistrement effacerait ce qui vient d'arriver). Même évènement pour un autre onglet.
 *   Limite connue : entre la lecture et l'écriture (quelques dixièmes de seconde), un autre
 *   appareil peut écrire sans que le serveur le signale. Seul ForêtMap pourrait fermer cette
 *   fenêtre (écriture refusée si l'état a changé depuis la lecture).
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
 * Le mode Souder (souder.js) et la vue enseignant (compte.js) s'en servent tous les deux :
 * src/compte/cartes.11tydata.js donne les profils sous cette même forme.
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

  // ---------- synchronisation (facultative) : protocole décrit en tête de fichier ----------
  const PREFIXE_BASE = 'buildiot:sync:v1:'; // hors du préfixe des états : lister() ne le lit pas
  const DELAIS_ESSAI = [5000, 15000, 60000]; // après un échec ; ensuite chaque minute
  const copie = (e) => JSON.parse(JSON.stringify(e));
  const heure = (e) => (e && Date.parse(e.maj)) || 0; // maj se compare comme une date, pas comme un texte
  const meme = (a, b) => !!a && !!b && a.profil === b.profil && String(a.carte) === String(b.carte);
  const compte = () => (window.CompteForetmap && window.CompteForetmap.connecte ? window.CompteForetmap : null);
  const chemin = (profil, carte) => `/api/buildiot/avancement/${encodeURIComponent(profil)}/${encodeURIComponent(carte)}`;

  // « Base » : dernier état que ce navigateur sait commun avec le serveur, par carte.
  const communs = {
    lire(profil, carte) {
      try {
        return normaliser(JSON.parse(localStorage.getItem(`${PREFIXE_BASE}${profil}:${carte}`) || 'null'), profil, carte);
      } catch (e) {
        return null; // sans base, la fusion garde tout (réunion) : rien ne se perd
      }
    },
    ecrire(etat) {
      try {
        localStorage.setItem(`${PREFIXE_BASE}${etat.profil}:${etat.carte}`, JSON.stringify(etat));
      } catch (e) {
        /* stockage plein : on garde l'ancienne base */
      }
    },
  };

  // Mémoire de l'onglet (sessionStorage) : la carte dont un geste attend encore son envoi. Si l'élève
  // quitte la page avant la fin de l'échange, la page suivante du site le reprend (compte.js charge
  // alors ce fichier). Seulement { profil, carte } : rien de personnel.
  const CLE_ATTENTE = 'buildiot:sync:attente';
  const attente = {
    lire() {
      try {
        const a = JSON.parse(sessionStorage.getItem(CLE_ATTENTE) || 'null');
        return a && a.profil && a.carte != null ? { profil: String(a.profil), carte: String(a.carte) } : null;
      } catch (e) {
        return null;
      }
    },
    noter(carte) {
      try {
        if (carte) sessionStorage.setItem(CLE_ATTENTE, JSON.stringify(carte));
        else sessionStorage.removeItem(CLE_ATTENTE);
      } catch (e) {
        /* pas de mémoire d'onglet : l'envoi se fera à la prochaine ouverture de la carte */
      }
    },
  };

  // Même contenu ? (l'ordre des pièces et la date ne comptent pas)
  function pareil(a, b) {
    const ens = (x, y) => x.length === y.length && x.every((r) => y.includes(r));
    const cochees = (c) => Object.keys(c).filter((k) => c[k]);
    return (
      a.depart === b.depart &&
      a.entree === b.entree &&
      ens(a.posees, b.posees) &&
      ens(a.pasRecues, b.pasRecues) &&
      ens(cochees(a.controles), cochees(b.controles))
    );
  }

  // Fusion à trois états. Fonction pure : ne lit ni le stockage, ni la page, ni le réseau.
  //   base    : dernier état commun avec le serveur (null si cet appareil n'en a pas encore)
  //   ici     : état de ce navigateur (null si la carte n'y a jamais été enregistrée)
  //   distant : état rendu par le serveur (null s'il n'a rien pour cette carte)
  // Rend l'état qui garde le travail des deux côtés, ou null si les deux sont vides.
  function fusionner(base, ici, distant, maintenant = Date.now()) {
    ici = normaliser(ici);
    distant = normaliser(distant);
    if (!ici || !distant) return ici || distant;
    base = normaliser(base, ici.profil, ici.carte);
    // Listes de pièces : tout ce qu'un côté a, moins ce que l'un des deux a retiré depuis la base.
    const liste = (champ) => {
      const retirees = base ? base[champ].filter((r) => !ici[champ].includes(r) || !distant[champ].includes(r)) : [];
      return [...new Set([...distant[champ], ...ici[champ]])].filter((r) => !retirees.includes(r));
    };
    const posees = liste('posees');
    // Cases des contrôles : la valeur du côté qui a changé depuis la base (sans base : cochée si l'un des deux).
    const controles = {};
    for (const k of new Set([...Object.keys(distant.controles), ...Object.keys(ici.controles)])) {
      const avant = !!(base && base.controles[k]);
      controles[k] = !!ici.controles[k] !== avant ? !!ici.controles[k] : !!distant.controles[k];
    }
    return Object.assign({}, distant, ici, {
      depart: ici.depart || distant.depart,
      entree: distant.entree !== (base ? base.entree : null) ? distant.entree : ici.entree,
      posees,
      pasRecues: liste('pasRecues').filter((r) => !posees.includes(r)),
      controles,
      // Postérieur aux deux : le serveur l'accepte, et la page l'adopte à la place de son état.
      maj: new Date(Math.max(maintenant, heure(ici) + 1, heure(distant) + 1)).toISOString(),
    });
  }

  // État rendu par le serveur : accepté seulement s'il a la forme attendue et s'il est bien celui
  // de la carte demandée. (Un état sans liste de pièces, lu comme « tout retiré », viderait la carte.)
  function recu(etat, profil, carte) {
    if (etat == null) return null; // le serveur n'a rien pour cette carte
    const e = normaliser(etat);
    if (!e || !Array.isArray(etat.posees) || e.profil !== profil || e.carte !== String(carte)) throw new Error('état reçu illisible');
    e.maj = new Date(heure(e)).toISOString(); // même écriture de la date que les états d'ici (la page les compare)
    return e;
  }

  let courante = null; // { profil, carte } de la carte ouverte
  let aEnvoyer = null; // { profil, carte } : carte dont l'état d'ici attend d'être envoyé
  let gestes = 0; // nombre de gestes enregistrés (pour savoir si un échange a tout pris)
  let partis = -1; // valeur de « gestes » au dernier envoi lancé (pas deux envois pour le même geste)
  let minuteur = null; // délai après un geste
  let prochainEssai = null; // nouvel essai après un échec
  let echecs = 0; // échecs de suite
  let file = Promise.resolve(); // un seul échange à la fois
  let dernier = { profil: '', carte: '', quand: 0 }; // dernier échange réussi

  function signaler(etat) {
    if (window.CompteForetmap) window.CompteForetmap.signalerSync(etat);
    if (etat === 'ok') alerter('');
  }
  // Problème à dire à l'élève : la page l'affiche (évènement « avancement:alerte »)
  // jusqu'au prochain échange réussi. Texte vide : plus rien à dire.
  function alerter(texte) {
    window.dispatchEvent(new CustomEvent('avancement:alerte', { detail: texte }));
  }
  // ForêtMap refuse (400) un maj en avance de plus de 2 minutes sur son horloge : l'état d'un
  // appareil mal réglé effacerait sinon celui des autres. Si l'appareil est à l'heure, c'est que
  // l'état gardé ici porte encore l'ancienne date : le prochain geste lui en donne une juste.
  async function alerterHeure(r, etat) {
    const corps = await r.json().catch(() => null);
    if (!/horloge/i.test((corps && corps.error) || '')) return;
    alerter(
      Date.parse(etat.maj) > Date.now() + 60000
        ? "L'heure est réglée : note ta prochaine étape et ton avancement partira."
        : "L'heure de cet appareil est en avance : ton avancement reste ici, il n'est pas envoyé. Règle l'heure, puis continue."
    );
  }

  // Un échange avec le serveur pour une carte : lire, fusionner, ranger, renvoyer si besoin.
  // Rend true (le serveur et ce navigateur ont le même contenu) ou false (envoi refusé pour de bon).
  // Lève une erreur si l'échange est à refaire plus tard (réseau, serveur, réponse illisible).
  async function echanger({ profil, carte }, keepalive) {
    const c = compte();
    const adresse = chemin(profil, carte);
    let r = await c.requete(adresse, { keepalive });
    if (!r || !r.ok) throw new Error('lecture impossible');
    let distant = recu((await r.json()).etat, profil, carte);
    for (let tour = 0; tour < 3; tour++) {
      // L'état d'ici est relu à chaque tour : un geste a pu arriver pendant la requête.
      const ici = normaliser(local.lire(profil, carte), profil, carte);
      const fusion = fusionner(communs.lire(profil, carte), ici, distant);
      if (!fusion) return true; // rien ici, rien sur le serveur
      if (!ici || !pareil(fusion, ici)) {
        // Quelque chose vient d'ailleurs : on le range, puis on prévient la page.
        local.ecrire(fusion);
        window.dispatchEvent(new CustomEvent('avancement:maj', { detail: copie(fusion) }));
      }
      // Ce navigateur contient maintenant tout ce que le serveur a : c'est le nouvel état commun.
      if (distant) communs.ecrire(distant);
      if (distant && pareil(fusion, distant)) return true; // le serveur a déjà tout
      r = await c.requete(adresse, { method: 'PUT', body: JSON.stringify({ etat: fusion }), keepalive });
      if (!r) throw new Error('non connecté');
      if (r.ok) {
        communs.ecrire(fusion);
        return true;
      }
      if (r.status === 409) {
        // Le serveur a changé depuis la lecture : on fusionne avec ce qu'il rend, puis on renvoie.
        distant = recu(((await r.json().catch(() => null)) || {}).etat, profil, carte);
        if (!distant) throw new Error('refus sans état');
      } else if (r.status === 400) {
        await alerterHeure(r, fusion); // refus définitif (heure de l'appareil, état invalide) : on n'insiste pas
        return false;
      } else {
        // 5xx, 429, ou 401/403 passager (une vraie fin de session est traitée par compte.js).
        throw new Error(`HTTP ${r.status}`);
      }
    }
    throw new Error('trop de conflits');
  }

  // Lance un échange pour une carte, à la suite de celui qui est en cours. Ne lève jamais d'erreur.
  function synchroniser(cible, options = {}) {
    clearTimeout(prochainEssai);
    file = file.then(async () => {
      if (!cible || !compte()) return;
      const vus = gestes;
      signaler('attente');
      try {
        const fait = await echanger(cible, !!options.keepalive);
        echecs = 0;
        if (vus === gestes && meme(aEnvoyer, cible)) aEnvoyer = null;
        if (vus === gestes && meme(attente.lire(), cible)) attente.noter(null);
        if (!fait) return signaler('erreur'); // l'alerte, s'il y en a une, dit quoi faire
        dernier = { profil: cible.profil, carte: cible.carte, quand: Date.now() };
        signaler('ok');
      } catch (e) {
        // Hors ligne, serveur indisponible : l'état reste ici, on réessaie un peu plus tard.
        partis = -1;
        echecs += 1;
        signaler('erreur');
        if (!compte()) return;
        if (echecs >= 2) alerter('Pas de réponse de ForêtMap : ton avancement reste ici et partira dès que possible.');
        clearTimeout(prochainEssai);
        prochainEssai = setTimeout(() => synchroniser(cible), DELAIS_ESSAI[Math.min(echecs, DELAIS_ESSAI.length) - 1]);
      }
    });
    return file;
  }

  // Envoie maintenant ce qui attend. Rend la promesse de l'échange en cours.
  function envoyer(options) {
    clearTimeout(minuteur);
    minuteur = null;
    if (!aEnvoyer || partis === gestes) return file; // rien à envoyer, ou déjà en route
    partis = gestes;
    return synchroniser(aEnvoyer, options);
  }

  function programmer(etat) {
    if (!compte()) return; // sans connexion : tout partira à la connexion, par la fusion
    aEnvoyer = { profil: etat.profil, carte: String(etat.carte) };
    attente.noter(aEnvoyer);
    gestes += 1;
    clearTimeout(minuteur);
    minuteur = setTimeout(envoyer, DELAI_ENVOI);
  }

  // Retour au premier plan : un autre appareil a pu avancer pendant que l'onglet dormait.
  function relire() {
    if (!courante || !compte()) return;
    if (!aEnvoyer && meme(dernier, courante) && Date.now() - dernier.quand < 2000) return; // on vient de le faire
    synchroniser(courante);
  }

  // Un geste fait juste avant de quitter une page attend peut-être encore son envoi : il part d'ici.
  function reprendre() {
    const carte = attente.lire();
    if (carte && !meme(carte, courante)) synchroniser(carte);
  }

  window.addEventListener('compte:change', (ev) => {
    if (ev.detail && ev.detail.connecte) {
      reprendre();
      return synchroniser(courante);
    }
    // Déconnecté : plus d'envoi, plus d'essai, plus d'alerte. L'état reste dans ce navigateur.
    clearTimeout(minuteur);
    clearTimeout(prochainEssai);
    minuteur = null;
    aEnvoyer = null;
    echecs = 0;
    alerter('');
  });
  window.addEventListener('online', () => {
    if (aEnvoyer) envoyer();
    else synchroniser(courante);
  });
  // Quitter la page : on envoie tout de suite ce qui attend.
  window.addEventListener('pagehide', () => {
    if (aEnvoyer) envoyer({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (aEnvoyer) envoyer({ keepalive: true });
    } else {
      relire();
    }
  });
  // Page ressortie du cache du navigateur (retour arrière) : même chose.
  window.addEventListener('pageshow', (ev) => {
    if (ev.persisted) relire();
  });
  // Autre onglet du même navigateur : l'état qu'il vient de ranger est donné à la page.
  window.addEventListener('storage', (ev) => {
    if (!courante || ev.key !== cle(courante.profil, courante.carte) || !ev.newValue) return;
    try {
      const e = normaliser(JSON.parse(ev.newValue), courante.profil, courante.carte);
      if (e) window.dispatchEvent(new CustomEvent('avancement:maj', { detail: e }));
    } catch (e) {
      /* valeur illisible : ignorée */
    }
  });

  if (compte()) reprendre(); // fichier chargé par compte.js sur une autre page, session déjà ouverte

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
      // Une autre carte attendait son envoi : elle part d'abord.
      if (aEnvoyer && !meme(aEnvoyer, courante)) envoyer();
      synchroniser(courante);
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
    // Envoie tout de suite ce qui attend (avant « Se déconnecter »). Rend une promesse, tenue
    // quand l'échange en cours est fini, réussi ou non.
    vider() {
      return envoyer();
    },
    normaliser,
    bilan,
    fusionner,
  };
})();
