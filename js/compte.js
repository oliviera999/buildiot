/* Connexion par ForêtMap (jalon J4) : facultative. Le site marche sans.
 *
 * - Le bloc de connexion reste masqué tant que l'API n'a pas répondu et que l'on ne sait pas si
 *   une session est déjà ouverte : un élève connecté ne voit jamais « Se connecter ».
 * - La connexion passe par le rebond Google de ForêtMap. Au retour, ForêtMap a posé un cookie
 *   httpOnly sur son propre domaine (illisible ici) et renvoie « #foretmap=connecte », sans
 *   aucun secret dans l'adresse. Ce script demande alors un jeton court (1 h) à l'API.
 * - Le jeton reste EN MÉMOIRE seulement : jamais dans l'adresse, jamais dans localStorage ni
 *   sessionStorage, jamais dans la console. Fermer l'onglet l'oublie ; la page suivante en
 *   redemande un (le cookie de ForêtMap dure une journée de cours, « Se déconnecter » le ferme).
 * - Une panne passagère de ForêtMap (erreur 5xx, 429, réseau) ne déconnecte pas. Une vraie fin
 *   de session est dite à l'élève par un message qui reste affiché.
 * - Il expose window.CompteForetmap ({ connecte, requete, signalerSync }) à avancement.js, et
 *   prévient par l'évènement « compte:change » ({ connecte, utilisateur }).
 * - Si un geste du mode Souder attend encore son envoi quand on change de page, il charge
 *   avancement.js sur la page suivante pour que l'envoi reprenne (reprendreEnvoi).
 * - Sur /compte/cartes/, il remplit la vue enseignant (avancement par carte), avec la même règle
 *   de compteur et de verrou que le mode Souder (Avancement.bilan, dans avancement.js).
 */
(function () {
  const racine = document.getElementById('connexion');
  if (!racine) return;
  // L'API n'est appelée que depuis le site publié : ailleurs (copie locale, tests des autres
  // pages), aucune requête ne part. Les tests de ce module ouvrent une porte explicite en posant
  // window.__buildiotApi avant le chargement de la page ; cette porte n'existe que sur une copie
  // locale, jamais sur le site publié.
  const ORIGINES_SITE = ['https://buildiot.olution.info'];
  const COPIE_LOCALE = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const forcee = COPIE_LOCALE && typeof window.__buildiotApi === 'string' ? window.__buildiotApi : '';
  const API = (forcee || (ORIGINES_SITE.includes(location.origin) ? racine.dataset.api || '' : '')).replace(/\/+$/, '');
  const CLE_RETOUR = 'buildiot:compte:retour'; // page à rouvrir après Google (pas un secret)
  const CLE_EVT = 'buildiot:compte:evenement'; // retour en attente (connecte, code, erreur)
  const $ = (sel) => racine.querySelector(sel);

  let jeton = null; // en mémoire seulement
  let expireA = 0;
  let utilisateur = null;
  let disponible = false;
  let renouvellement = null;

  const ERREURS = {
    oauth_email_not_allowed: "Cette adresse Google n'est pas acceptée : utilise ton adresse de l'établissement.",
    oauth_account_not_found: "Aucun compte ForêtMap pour cette adresse : demande à ton enseignant.",
    oauth_account_inactive: 'Ce compte ForêtMap est désactivé.',
    oauth_mfa_enroll_required: "Ton compte doit d'abord activer la double authentification dans ForêtMap.",
    oauth_google_refused: 'Connexion annulée.',
    oauth_invalid_state: 'La connexion a expiré : recommence.',
  };
  // Infobulle du témoin de synchronisation : l'état se lit aussi en mots, pas seulement à la couleur.
  const TITRES_SYNC = {
    '': "Connecté avec ForêtMap : l'avancement des cartes se synchronise",
    attente: 'Synchronisation avec ForêtMap en cours…',
    ok: 'Avancement enregistré sur ForêtMap',
    erreur: "Avancement pas encore envoyé à ForêtMap : il reste dans ce navigateur et repartira",
  };

  // ---------- petits outils ----------
  function lireSession(cle) {
    try {
      return sessionStorage.getItem(cle);
    } catch (e) {
      return null;
    }
  }
  function ecrireSession(cle, valeur) {
    try {
      if (valeur == null) sessionStorage.removeItem(cle);
      else sessionStorage.setItem(cle, valeur);
    } catch (e) {
      /* stockage indisponible : on fait sans */
    }
  }
  // Requête vers l'API, abandonnée après « delai » millisecondes sans réponse.
  async function appel(chemin, options = {}, delai = 6000) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), delai);
    try {
      return await fetch(API + chemin, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(minuteur);
    }
  }
  // Message sous le bloc. Une information s'efface seule après 8 s ; un message à garder (erreur,
  // fin de session) reste jusqu'à la prochaine action dans le bloc.
  function message(texte, garder) {
    const m = $('[data-message]');
    if (!m) return;
    m.textContent = texte || '';
    m.hidden = !texte;
    clearTimeout(message.minuteur);
    if (texte && !garder) message.minuteur = setTimeout(() => (m.hidden = true), 8000);
  }
  function prevenir() {
    window.dispatchEvent(new CustomEvent('compte:change', { detail: { connecte: !!jeton, utilisateur } }));
  }
  // Un geste fait juste avant de quitter le mode Souder attend peut-être encore son envoi
  // (avancement.js le note dans la mémoire de l'onglet) : sur une page qui n'a pas avancement.js,
  // on le charge, et il reprend l'envoi. Sans geste en attente, rien n'est chargé.
  function reprendreEnvoi() {
    if (window.Avancement || !lireSession('buildiot:sync:attente')) return;
    const script = document.createElement('script');
    script.src = '/js/avancement.js';
    document.head.appendChild(script);
  }

  // ---------- affichage de l'en-tête ----------
  function afficher(vue) {
    racine.hidden = !disponible;
    racine.dataset.vue = vue;
    $('[data-hors]').hidden = vue !== 'hors';
    $('[data-dedans]').hidden = vue !== 'dedans';
    $('[data-code]').hidden = vue !== 'code';
    if (vue === 'dedans' && utilisateur) {
      $('[data-prenom]').textContent = utilisateur.prenom || 'Connecté';
      $('[data-enseignant]').hidden = !utilisateur.enseignant;
    }
    if (vue === 'code') $('[data-code] input').focus();
  }

  // ---------- session ----------
  function ouvrir(corps) {
    if (!corps || !corps.connecte || !corps.jeton) return false;
    const avant = jeton ? JSON.stringify(utilisateur) : null;
    jeton = corps.jeton;
    expireA = Date.now() + Math.max(60, Number(corps.expireDans) || 3600) * 1000 - 60000;
    utilisateur = corps.utilisateur || { prenom: '', enseignant: false };
    afficher('dedans');
    // Un simple renouvellement du jeton (même personne) ne change rien pour le reste de la page.
    if (avant !== JSON.stringify(utilisateur)) {
      message('');
      prevenir();
      reprendreEnvoi();
    }
    return true;
  }
  // dire : la session s'est finie sans que l'élève le demande, on le lui dit.
  function fermer(dire) {
    const etaitConnecte = !!jeton;
    jeton = null;
    expireA = 0;
    utilisateur = null;
    afficher('hors');
    if (!etaitConnecte) return;
    prevenir();
    if (dire) message('Ta connexion ForêtMap est terminée : reconnecte-toi pour envoyer ton avancement.', true);
  }
  // Demande un jeton à l'API grâce au cookie httpOnly de ForêtMap (même site).
  // La session n'est fermée que si ForêtMap le dit (réponse « pas connecté », 401 ou 403) : une
  // panne passagère (5xx, 429, réseau, réponse illisible) laisse tout en l'état.
  function renouveler() {
    if (renouvellement) return renouvellement;
    renouvellement = appel('/api/buildiot/session', { method: 'POST', credentials: 'include' })
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) return fermer(true);
        const corps = r.ok ? await r.json().catch(() => null) : null;
        if (corps && !ouvrir(corps)) fermer(true);
      })
      .catch(() => {})
      .then(() => !!jeton)
      .finally(() => (renouvellement = null));
    return renouvellement;
  }

  // Requête authentifiée vers l'API buildiot (renouvelle le jeton si besoin, une fois sur 401).
  // Abandonnée après 10 s sans réponse : avancement.js réessaiera.
  async function requete(chemin, options = {}) {
    if (!jeton) return null;
    if (Date.now() > expireA) await renouveler();
    if (!jeton) return null;
    const faire = () =>
      appel(
        chemin,
        {
          ...options,
          headers: { ...(options.headers || {}), Authorization: `Bearer ${jeton}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
        },
        10000,
      );
    let r = await faire();
    if (r.status === 401) {
      await renouveler();
      if (!jeton) return null;
      r = await faire();
    }
    return r;
  }

  function connecter() {
    ecrireSession(CLE_RETOUR, location.pathname + location.search);
    const url = `${API}/api/auth/google/start?mode=student&return_origin=${encodeURIComponent(location.origin)}`;
    location.assign(url);
  }
  async function deconnecter() {
    const bouton = $('[data-action="deconnecter"]');
    if (bouton.disabled) return;
    bouton.disabled = true;
    // Le dernier geste attend peut-être encore son envoi : il part d'abord (3 s au plus).
    const avancement = window.Avancement;
    if (avancement && avancement.vider) await Promise.race([avancement.vider(), new Promise((r) => setTimeout(r, 3000))]);
    fermer();
    bouton.disabled = false;
    try {
      await appel('/api/buildiot/session', { method: 'DELETE', credentials: 'include' });
    } catch (e) {
      /* hors ligne : le cookie expirera de lui-même */
    }
    message('Déconnecté. L’avancement reste dans ce navigateur.');
  }
  let codeEnCours = false; // un seul envoi du code à la fois (double appui sur « Valider »)
  async function envoyerCode(ev) {
    ev.preventDefault();
    const champ = $('[data-code] input');
    const bouton = $('[data-code] button[type="submit"]');
    const code = champ.value.replace(/\s+/g, '');
    if (!code || codeEnCours) return;
    codeEnCours = true;
    bouton.disabled = true;
    message('');
    try {
      const r = await appel('/api/buildiot/session/code', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(/^\d{6}$/.test(code) ? { code } : { codeSecours: code }),
      });
      const corps = await r.json().catch(() => null);
      champ.value = '';
      if (ouvrir(corps)) return;
      if (r.status === 401 && corps && corps.code === 'MFA_TOKEN_INVALID') {
        afficher('hors');
        message('La connexion a expiré : recommence.', true);
      } else {
        message((corps && corps.error) || 'Code refusé.', true);
      }
    } catch (e) {
      message('ForêtMap ne répond pas : réessaie.', true);
    } finally {
      codeEnCours = false;
      bouton.disabled = false;
      if (!$('[data-code]').hidden) champ.focus(); // code refusé : le champ est prêt pour un nouvel essai
    }
  }

  // ---------- retour de Google ----------
  // Lit et efface aussitôt le fragment posé par ForêtMap (#foretmap=… ou #oauth_error=…).
  function lireRetour() {
    const h = location.hash.slice(1);
    if (!/^(foretmap|oauth_error)=/.test(h)) return null;
    history.replaceState(null, '', location.pathname + location.search);
    const p = new URLSearchParams(h);
    if (p.get('oauth_error')) return `erreur:${p.get('oauth_error')}`;
    return p.get('foretmap') === 'code' ? 'code' : 'connecte';
  }
  // Page d'où l'on est parti, seulement si elle est bien sur ce site. L'adresse est résolue comme
  // le fera le navigateur (« /\hôte » ou « //hôte » mènent ailleurs : refusés).
  function pageDeRetour(retour) {
    try {
      const u = new URL(retour, location.origin);
      return u.origin === location.origin ? u.pathname + u.search : null;
    } catch (e) {
      return null;
    }
  }

  // Retour de Google : traité tout de suite (on efface le fragment, on rouvre la page de départ).
  function retourImmediat() {
    const evt = lireRetour();
    if (evt) {
      // ForêtMap renvoie à la racine : on rouvre la page d'où l'on est parti.
      const retour = lireSession(CLE_RETOUR);
      ecrireSession(CLE_RETOUR, null);
      const page = retour ? pageDeRetour(retour) : null;
      if (page && page !== location.pathname + location.search) {
        ecrireSession(CLE_EVT, evt);
        location.replace(page);
        return { redirige: true };
      }
      return { evt };
    }
    const enAttente = lireSession(CLE_EVT);
    ecrireSession(CLE_EVT, null);
    return { evt: enAttente };
  }

  // Appels réseau : seulement une fois la page chargée, pour ne rien disputer à la page
  // (images d'étape, mode Souder). Le site reste entièrement utilisable pendant ce temps.
  async function demarrer(evt) {
    // Hors du site publié (pas d'API) : pas de connexion proposée, aucune requête.
    if (API) {
      try {
        const r = await appel('/api/buildiot/etat', {}, 4000);
        const etat = r.ok ? await r.json() : null;
        disponible = !!(etat && etat.ok);
        if (disponible && etat.google === false) racine.dataset.google = 'non';
      } catch (e) {
        disponible = false;
      }
    }
    if (!disponible) {
      racine.hidden = true;
      return;
    }
    if (evt === 'code') return afficher('code');
    // Le bloc ne s'affiche qu'une fois la session connue : un élève déjà connecté ne voit pas
    // passer le bouton « Se connecter ».
    await renouveler();
    if (!jeton) afficher('hors');
    if (evt && evt.startsWith('erreur:')) {
      // Seuls les messages prévus s'affichent : jamais le texte porté par l'adresse.
      message(ERREURS[evt.slice(7)] || "La connexion n'a pas abouti : réessaie.", true);
    } else if (evt === 'connecte' && !jeton) {
      message("La connexion n'a pas abouti : réessaie.", true);
    }
    // Connexion Google fermée par ForêtMap : sans session ouverte, rien à proposer.
    if (!jeton && racine.dataset.google === 'non') racine.hidden = true;
  }

  // Toute action dans le bloc efface le message affiché (avant que l'action n'en pose un autre).
  racine.addEventListener('click', (ev) => ev.target.closest('button') && message(''), true);
  $('[data-action="connecter"]').addEventListener('click', connecter);
  $('[data-action="deconnecter"]').addEventListener('click', deconnecter);
  $('[data-action="annuler-code"]').addEventListener('click', () => afficher('hors'));
  $('[data-code]').addEventListener('submit', envoyerCode);

  // Témoin de synchronisation (posé par avancement.js) : attente, ok, erreur.
  function signalerSync(etat) {
    racine.dataset.sync = etat || '';
    $('.connexion-nom').title = TITRES_SYNC[etat] || TITRES_SYNC[''];
  }

  window.CompteForetmap = {
    get connecte() {
      return !!jeton;
    },
    requete,
    signalerSync,
  };

  // ---------- vue enseignant : /compte/cartes/ ----------
  const zone = document.getElementById('cartes-enseignant');
  const etatZone = (id) => {
    for (const el of zone.querySelectorAll('[data-etat]')) el.hidden = el.dataset.etat !== id;
  };
  if (zone) etatZone('attente'); // « Chargement… » : affiché par ce script, donc jamais à côté du message « sans JavaScript »

  function vueEnseignant() {
    if (!zone) return;
    // Profils dans la même forme que « donnees-souder » : Avancement.bilan calcule « fait / total »
    // et le verrou, exactement comme le mode Souder.
    const donnees = JSON.parse(document.getElementById('donnees-cartes').textContent);
    const ordre = Object.keys(donnees.profils);
    const { bilan, normaliser } = window.Avancement;
    let cartes = [];
    let tour = 0;
    const rafraichir = async () => {
      const ceTour = ++tour;
      if (!disponible) return etatZone('indisponible');
      if (!jeton) return etatZone('hors');
      if (!utilisateur || !utilisateur.enseignant) return etatZone('eleve');
      etatZone('chargement');
      let r = null;
      let corps = null;
      try {
        r = await requete('/api/buildiot/cartes');
        if (r && r.ok) corps = await r.json();
      } catch (e) {
        corps = null; // pas de réponse, ou réponse illisible
      }
      if (ceTour !== tour) return; // une demande plus récente est partie entre-temps
      if (r && r.status === 403) return etatZone('eleve');
      if (!corps || !Array.isArray(corps.cartes)) return etatZone('erreur');
      cartes = corps.cartes;
      remplir();
      etatZone('liste');
    };
    function remplir() {
      const corps = zone.querySelector('tbody');
      corps.textContent = '';
      const filtre = zone.querySelector('[data-filtre]').value;
      // Une ligne par carte connue d'un profil du site, rangées par profil puis par numéro de carte.
      const liste = cartes
        .map((c) => (c && donnees.profils[c.profil] ? { ...c, etat: normaliser(c.etat, c.profil, c.carte) } : null))
        .filter((c) => c && c.etat && (!filtre || c.profil === filtre))
        .sort((a, b) => ordre.indexOf(a.profil) - ordre.indexOf(b.profil) || String(a.carte).localeCompare(String(b.carte), 'fr', { numeric: true }));
      zone.querySelector('[data-vide]').hidden = liste.length > 0;
      for (const c of liste) {
        const p = donnees.profils[c.profil];
        const b = bilan(p, c.etat);
        const tr = document.createElement('tr');
        const cellule = (texte, cls) => {
          const td = document.createElement('td');
          td.textContent = texte;
          if (cls) td.className = cls;
          tr.appendChild(td);
          return td;
        };
        // Chaque carte ouvre directement son guide Souder (profil + numéro), comme le QR de la carte.
        const lien = (td) => {
          const a = document.createElement('a');
          a.href = `/souder/${encodeURIComponent(c.profil)}/?carte=${encodeURIComponent(c.carte)}`;
          a.textContent = td.textContent;
          td.textContent = '';
          td.appendChild(a);
        };
        lien(cellule(p.nom));
        lien(cellule(String(c.carte), 'num'));
        const tdFait = cellule(`${b.fait}/${b.total}`, 'num');
        const barre = document.createElement('span');
        barre.className = 'jauge';
        barre.style.setProperty('--part', String(Math.round((100 * b.fait) / b.total)));
        tdFait.appendChild(barre);
        cellule(b.verrouOuvert ? 'ouvert' : 'fermé', b.verrouOuvert ? 'verrou ouvert' : 'verrou ferme');
        // Pièces pas encore reçues : valeur, tolérance (précis / tolérant, avec sa couleur) et alternatives.
        const tdReprendre = cellule('');
        const manquantes = c.etat.pasRecues.filter((r) => p.pieces[r]);
        if (!manquantes.length) tdReprendre.textContent = '—';
        for (const r of manquantes) {
          const x = p.pieces[r];
          const li = document.createElement('p');
          li.className = 'reprendre-piece';
          const ref = document.createElement('b');
          ref.textContent = r;
          li.append(ref, ` ${x.v}`);
          if (x.t) {
            const tol = document.createElement('span');
            tol.className = x.tp ? 'tol-precis' : 'tol-tolerant';
            tol.textContent = `(${x.t})`;
            li.append(' ', tol);
          }
          if (x.al) {
            const alt = document.createElement('details');
            alt.className = 'alt';
            const titre = document.createElement('summary');
            titre.textContent = 'Alternatives';
            const texte = document.createElement('p');
            texte.textContent = x.al;
            alt.append(titre, texte);
            li.appendChild(alt);
          }
          tdReprendre.appendChild(li);
        }
        const d = c.maj ? new Date(c.maj) : null;
        cellule(d && !isNaN(d) ? d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
        corps.appendChild(tr);
      }
    }
    zone.querySelector('[data-filtre]').addEventListener('change', remplir);
    for (const b of zone.querySelectorAll('[data-action="actualiser"]')) b.addEventListener('click', rafraichir);
    window.addEventListener('compte:change', rafraichir);
    rafraichir();
  }

  const retour = retourImmediat();
  if (!retour.redirige) {
    const lancer = () => setTimeout(() => demarrer(retour.evt).then(vueEnseignant), 0);
    if (document.readyState === 'complete') lancer();
    else window.addEventListener('load', lancer, { once: true });
  }
})();
