/* Connexion par ForêtMap (jalon J4) : facultative. Le site marche sans.
 *
 * - Le bouton « Se connecter avec ForêtMap » reste masqué tant que l'API ne répond pas.
 * - La connexion passe par le rebond Google de ForêtMap. Au retour, ForêtMap a posé un cookie
 *   httpOnly sur son propre domaine (illisible ici) et renvoie « #foretmap=connecte », sans
 *   aucun secret dans l'adresse. Ce script demande alors un jeton court (1 h) à l'API.
 * - Le jeton reste EN MÉMOIRE seulement : jamais dans l'adresse, jamais dans localStorage ni
 *   sessionStorage, jamais dans la console. Fermer l'onglet l'oublie ; la page suivante en
 *   redemande un (le cookie de ForêtMap dure une journée de cours, « Se déconnecter » le ferme).
 * - Il expose window.CompteForetmap (requêtes authentifiées) à avancement.js, et prévient par
 *   l'évènement « compte:change » ({ connecte, utilisateur }).
 * - Sur /compte/cartes/, il remplit la vue enseignant (avancement par carte).
 */
(function () {
  const racine = document.getElementById('connexion');
  if (!racine) return;
  // L'API n'est appelée que depuis le site publié : ailleurs (copie locale, tests des autres
  // pages), aucune requête ne part. Les tests de ce module ouvrent une porte explicite en posant
  // window.__buildiotApi avant le chargement de la page.
  const ORIGINES_SITE = ['https://buildiot.olution.info'];
  const forcee = typeof window.__buildiotApi === 'string' ? window.__buildiotApi : '';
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
  async function appel(chemin, options = {}, delai = 6000) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), delai);
    try {
      return await fetch(API + chemin, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(minuteur);
    }
  }
  function message(texte) {
    const m = $('[data-message]');
    if (!m) return;
    m.textContent = texte || '';
    m.hidden = !texte;
    clearTimeout(message.minuteur);
    if (texte) message.minuteur = setTimeout(() => (m.hidden = true), 8000);
  }
  function prevenir() {
    window.dispatchEvent(new CustomEvent('compte:change', { detail: { connecte: !!jeton, utilisateur } }));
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
    jeton = corps.jeton;
    expireA = Date.now() + Math.max(60, Number(corps.expireDans) || 3600) * 1000 - 60000;
    utilisateur = corps.utilisateur || { prenom: '', enseignant: false };
    afficher('dedans');
    prevenir();
    return true;
  }
  function fermer() {
    const etaitConnecte = !!jeton;
    jeton = null;
    expireA = 0;
    utilisateur = null;
    afficher('hors');
    if (etaitConnecte) prevenir();
  }
  // Demande un jeton à l'API grâce au cookie httpOnly de ForêtMap (même site).
  function renouveler() {
    if (renouvellement) return renouvellement;
    renouvellement = appel('/api/buildiot/session', { method: 'POST', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((corps) => {
        if (!ouvrir(corps)) fermer();
        return !!jeton;
      })
      .catch(() => !!jeton)
      .finally(() => (renouvellement = null));
    return renouvellement;
  }

  // Requête authentifiée vers l'API buildiot (renouvelle le jeton si besoin, une fois sur 401).
  async function requete(chemin, options = {}) {
    if (!jeton) return null;
    if (Date.now() > expireA) await renouveler();
    if (!jeton) return null;
    const faire = () =>
      fetch(API + chemin, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${jeton}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
      });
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
    fermer();
    try {
      await appel('/api/buildiot/session', { method: 'DELETE', credentials: 'include' });
    } catch (e) {
      /* hors ligne : le cookie expirera de lui-même */
    }
    message('Déconnecté. L’avancement reste dans ce navigateur.');
  }
  async function envoyerCode(ev) {
    ev.preventDefault();
    const champ = $('[data-code] input');
    const code = champ.value.replace(/\s+/g, '');
    if (!code) return;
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
        message('La connexion a expiré : recommence.');
      } else {
        message((corps && corps.error) || 'Code refusé.');
      }
    } catch (e) {
      message('ForêtMap ne répond pas : réessaie.');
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

  // Retour de Google : traité tout de suite (on efface le fragment, on rouvre la page de départ).
  function retourImmediat() {
    const evt = lireRetour();
    if (evt) {
      // ForêtMap renvoie à la racine : on rouvre la page d'où l'on est parti.
      const retour = lireSession(CLE_RETOUR);
      ecrireSession(CLE_RETOUR, null);
      if (retour && retour !== location.pathname + location.search && /^\/(?!\/)/.test(retour)) {
        ecrireSession(CLE_EVT, evt);
        location.replace(retour);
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
    if (!API) {
      // Hors du site publié : pas de connexion proposée, aucune requête.
      racine.hidden = true;
      window.dispatchEvent(new CustomEvent('compte:indisponible'));
      return;
    }
    try {
      const r = await appel('/api/buildiot/etat', {}, 4000);
      const etat = r.ok ? await r.json() : null;
      disponible = !!(etat && etat.ok);
      if (disponible && etat.google === false) racine.dataset.google = 'non';
    } catch (e) {
      disponible = false;
    }
    if (!disponible) {
      racine.hidden = true;
      window.dispatchEvent(new CustomEvent('compte:indisponible'));
      return;
    }
    afficher('hors');
    if (evt === 'code') {
      afficher('code');
    } else {
      await renouveler();
      if (evt && evt.startsWith('erreur:')) {
        const code = evt.slice(7);
        message(ERREURS[code] || `La connexion n'a pas abouti (${code}).`);
      } else if (evt === 'connecte' && !jeton) {
        message("La connexion n'a pas abouti : réessaie.");
      }
      // Connexion Google fermée par ForêtMap : sans session ouverte, rien à proposer.
      if (!jeton && racine.dataset.google === 'non') racine.hidden = true;
    }
    window.dispatchEvent(new CustomEvent('compte:pret', { detail: { connecte: !!jeton, utilisateur } }));
  }

  $('[data-action="connecter"]').addEventListener('click', connecter);
  $('[data-action="deconnecter"]').addEventListener('click', deconnecter);
  $('[data-action="annuler-code"]').addEventListener('click', () => afficher('hors'));
  $('[data-code]').addEventListener('submit', envoyerCode);

  // Témoin de synchronisation (posé par avancement.js) : attente, ok, erreur.
  function signalerSync(etat) {
    racine.dataset.sync = etat || '';
  }

  window.CompteForetmap = {
    get connecte() {
      return !!jeton;
    },
    get disponible() {
      return disponible;
    },
    get utilisateur() {
      return utilisateur;
    },
    requete,
    signalerSync,
  };

  const retour = retourImmediat();
  if (!retour.redirige) {
    const lancer = () => setTimeout(() => demarrer(retour.evt).then(vueEnseignant), 0);
    if (document.readyState === 'complete') lancer();
    else window.addEventListener('load', lancer, { once: true });
  }

  // ---------- vue enseignant : /compte/cartes/ ----------
  function vueEnseignant() {
    const zone = document.getElementById('cartes-enseignant');
    if (!zone) return;
    const donnees = JSON.parse(document.getElementById('donnees-cartes').textContent);
    const etatZone = (id) => {
      for (const el of zone.querySelectorAll('[data-etat]')) el.hidden = el.dataset.etat !== id;
    };
    const rafraichir = async () => {
      if (!disponible) return etatZone('indisponible');
      if (!jeton) return etatZone('hors');
      if (!utilisateur || !utilisateur.enseignant) return etatZone('eleve');
      etatZone('chargement');
      let r;
      try {
        r = await requete('/api/buildiot/cartes');
      } catch (e) {
        r = null;
      }
      if (!r || !r.ok) return etatZone(r && r.status === 403 ? 'eleve' : 'erreur');
      const corps = await r.json();
      remplir(corps.cartes || []);
      etatZone('liste');
    };
    function verrouOuvert(p, e) {
      const posees = new Set(e.posees || []);
      const option = (p.entree.options || []).find((o) => o.id === e.entree);
      const entree = (option ? option.alim : p.entree.defaut_alim || []).filter((r) => p.pieces.includes(r));
      const alim = [...p.alimFixe, ...entree];
      if (alim.some((r) => !posees.has(r))) return false;
      const ctl = e.controles || {};
      const avant = p.controles.filter((c) => !c.sousTension);
      if (avant.some((c) => !(c.n > 0 && Array.from({ length: c.n }, (_, i) => ctl[`${c.id}.${i}`]).every(Boolean)))) return false;
      return p.pointsBloquants === 0;
    }
    function remplir(cartes) {
      const corps = zone.querySelector('tbody');
      corps.textContent = '';
      const filtre = zone.querySelector('[data-filtre]').value;
      const liste = cartes.filter((c) => donnees.profils[c.profil] && c.etat && (!filtre || c.profil === filtre));
      zone.querySelector('[data-vide]').hidden = liste.length > 0;
      for (const c of liste) {
        const p = donnees.profils[c.profil];
        const fait = (c.etat.posees || []).filter((r) => p.pieces.includes(r)).length;
        const ouvert = verrouOuvert(p, c.etat);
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
        lien(cellule(c.carte, 'num'));
        const tdFait = cellule(`${fait}/${p.quantite}`, 'num');
        const barre = document.createElement('span');
        barre.className = 'jauge';
        barre.style.setProperty('--part', String(Math.round((100 * fait) / p.quantite)));
        tdFait.appendChild(barre);
        cellule(ouvert ? 'ouvert' : 'fermé', ouvert ? 'verrou ouvert' : 'verrou ferme');
        // Pièces pas encore reçues : valeur, tolérance (précis / tolérant) et alternatives de chacune.
        const tdReprendre = cellule('');
        const manquantes = (c.etat.pasRecues || []).filter((r) => p.pieces.includes(r));
        if (!manquantes.length) tdReprendre.textContent = '—';
        for (const r of manquantes) {
          const x = p.valeurs[r] || { v: '', t: '', al: '' };
          const li = document.createElement('p');
          li.className = 'reprendre-piece';
          const ref = document.createElement('b');
          ref.textContent = r;
          li.appendChild(ref);
          li.appendChild(document.createTextNode(` ${x.v}${x.t ? ` (${x.t})` : ''}`));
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
      remplir.dernier = cartes;
    }
    zone.querySelector('[data-filtre]').addEventListener('change', () => remplir(remplir.dernier || []));
    zone.querySelector('[data-action="actualiser"]').addEventListener('click', rafraichir);
    window.addEventListener('compte:change', rafraichir);
    rafraichir();
  }
})();
