// Mode Explorer : carte en 3D (model-viewer, servi par le site), panneau d'une pièce, surbrillance
// par étape, repérage des pièces polarisées (±), d'alimentation (⚡) et des cavaliers (∩).
// Tout marche aussi sans la 3D : la liste HTML des pièces, le panneau et les filtres restent actifs.
// model-viewer n'est demandé que sur cette page, et le modèle (quelques Mo) seulement quand son cadre
// approche de l'écran : rien de 3D n'est chargé ailleurs sur le site.

const racine = document.getElementById('explorer');
if (racine) demarrer(racine);

function demarrer(racine) {
  const d = JSON.parse(document.getElementById('donnees-explorer').textContent);
  const $ = (s, r = racine) => r.querySelector(s);
  const $$ = (s, r = racine) => [...r.querySelectorAll(s)];
  const mv = $('#ex-mv');
  const viewer = $('#ex-viewer');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Filtres « à repérer » (clé = data-filtre du bouton), du plus prioritaire au moins prioritaire quand une
  // pièce en a plusieurs. champ : le drapeau de la pièce dans les données ; aspect : sa couleur dans la scène
  // et la classe de son étiquette ; signe et mot : ce que dit l'étiquette (jamais une couleur seule).
  const FILTRES = {
    a: { champ: 'a', aspect: 'alim', signe: '⚡', mot: 'alim', nom: 'pièces d\'alimentation' },
    p: { champ: 'p', aspect: 'pol', signe: '±', mot: 'sens', nom: 'pièces polarisées' },
    c: { champ: 'c', aspect: 'cav', signe: '∩', mot: 'cavalier', nom: 'cavaliers' },
  };
  const etat = { etape: 0, filtres: { a: false, p: false, c: false }, choisie: null };
  let moteur = null; // surbrillance des pièces (null tant que le modèle n'est pas chargé)

  // ---------- Panneau de la pièce choisie ----------
  const echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Étiquettes de preuve ([estimé], [à vérifier]…) en pastille et espace insécable avant « : », comme
  // lib/rendu.mjs le fait pour la liste et les fiches (un test compare les deux rendus, pièce par pièce).
  const etiqueter = (t) => echapper(t)
    .replace(/\[((?:à vérifier|À VÉRIFIER|À CONFIRMER)[^\][]*)\]/g, '<mark class="a-verifier">$1</mark>')
    .replace(/\[((?:mesuré|simulé|estimé|calculé)[^\][]*)\]/g, '<span class="preuve">$1</span>')
    .replace(/ (?=[:;?!»])/g, '\u00a0')
    .replace(/« /g, '«\u00a0');
  const panneau = $('#ex-panneau');
  const panneauVide = panneau.innerHTML; // « Touche une pièce… », écrit dans la page
  function remplirPanneau() {
    const ref = etat.choisie;
    if (!ref) {
      panneau.innerHTML = panneauVide;
      return;
    }
    const x = d.pieces[ref];
    const e = d.etapes.find((s) => s.n === x.e);
    const marques = [];
    if (x.p) marques.push(`<p class="ex-marque pol"><b aria-hidden="true">±</b> <span><b>Pièce polarisée :</b> le sens compte.</span></p><p class="ex-sens"><b>Sens :</b> ${etiqueter(x.s)}</p>`);
    if (x.a) {
      const entree = d.entrees.includes(ref) ? ' Selon l\'entrée 5 V que tu utilises (réglage de départ du mode Souder).' : '';
      marques.push(`<p class="ex-marque alim"><b aria-hidden="true">⚡</b> <span><b>Touche à l'alimentation.</b>${entree}</span></p>`);
    }
    if (!x.x) marques.push('<p class="ex-marque hors">Cette pièce n\'est pas dessinée dans le modèle 3D.</p>');
    const liens = [];
    if (x.f) liens.push(`<a class="btn" href="${echapper(x.f)}">Fiche<span class="sr"> de ${echapper(ref)}</span></a>`);
    if (x.c) liens.push(`<a class="btn" href="/cavaliers/${d.id}/#cav-${echapper(ref)}">Sa position sur le plan des cavaliers</a>`);
    liens.push(`<a class="btn" href="/souder/${d.id}/">Souder ${echapper(d.nom)}</a>`, `<a class="btn" href="/guide/${d.id}/#etape-${x.e}">Voir l'étape dans le guide</a>`);
    panneau.innerHTML = `
      <p class="ex-ref-gros">${echapper(ref)}</p>
      <p class="ex-valeur">${echapper(x.v)}${x.t ? ` <span class="ex-tol ${x.tp ? 'tol-precis' : 'tol-tolerant'}">(${etiqueter(x.t)})</span>` : ''}</p>
      ${x.al ? `<details class="alt ex-alt"><summary>Alternatives</summary><p>${etiqueter(x.al)}</p></details>` : ''}
      <p class="ex-role-panneau">${x.r}</p>
      ${marques.join('')}
      <p class="ex-etape-panneau">Se pose à l'<b>étape ${x.e}</b>${e ? ` · ${echapper(e.titre)}` : ''}.</p>
      <p class="ex-liens">${liens.join(' ')}</p>`;
  }

  // ---------- Quelles pièces sont « allumées » ----------
  const toutes = Object.keys(d.pieces);
  const filtresActifs = () => Object.values(etat.filtres).some(Boolean);
  const dansPortee = (r) => !etat.etape || d.pieces[r].e === etat.etape;
  /** Filtre actif qui marque la pièce (le plus prioritaire), ou undefined. */
  const marque = (r) => Object.keys(FILTRES).find((f) => etat.filtres[f] && d.pieces[r][FILTRES[f].champ]);
  const actif = () => etat.etape > 0 || filtresActifs();
  /** La pièce répond à ce qui est demandé (étape et filtres) : c'est ce que le compteur compte. */
  const demandee = (r) => dansPortee(r) && (!filtresActifs() || !!marque(r));
  /** Aspect d'une pièce : 'choisie', 'alim', 'pol', 'cav', 'etape', 'estompee' ou null (aspect normal). */
  function aspect(r) {
    if (r === etat.choisie) return 'choisie';
    if (!actif()) return null;
    if (!dansPortee(r)) return 'estompee';
    const f = marque(r);
    if (f) return FILTRES[f].aspect;
    return etat.etape ? 'etape' : 'estompee';
  }
  // Sous un filtre, la pièce choisie reste dans la liste même sans la marque (elle n'est pas comptée).
  const visibleDansListe = (r) => demandee(r) || (dansPortee(r) && r === etat.choisie);

  // ---------- Liste HTML, boutons, compteur ----------
  function majInterface() {
    $$('.ex-puce').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.etape) === etat.etape)));
    $$('.ex-filtre').forEach((b) => b.setAttribute('aria-pressed', String(etat.filtres[b.dataset.filtre])));
    $$('.ex-piece').forEach((li) => {
      li.hidden = !visibleDansListe(li.dataset.ref);
      $('.ex-ref', li).setAttribute('aria-pressed', String(li.dataset.ref === etat.choisie));
      li.classList.toggle('choisie', li.dataset.ref === etat.choisie);
    });
    $$('.ex-groupe').forEach((g) => (g.hidden = !$$('.ex-piece:not([hidden])', g).length));
    const morceaux = [];
    if (etat.etape) morceaux.push(`étape ${etat.etape} (${d.etapes.find((s) => s.n === etat.etape).titre})`);
    for (const f of Object.keys(FILTRES)) if (etat.filtres[f]) morceaux.push(FILTRES[f].nom);
    const n = toutes.filter(demandee).length;
    $('#ex-compte').textContent = actif() ? `${n} pièce${n > 1 ? 's' : ''} : ${morceaux.join(', ')}.` : `Toutes les pièces (${toutes.length}).`;
    if (moteur) moteur.appliquer();
  }

  /** Choisir une pièce (ou la lâcher si c'était déjà elle). Le panneau n'est réécrit qu'ici. */
  function choisir(ref, { depuisListe = false } = {}) {
    etat.choisie = ref === etat.choisie ? null : ref;
    remplirPanneau();
    majInterface();
    if (moteur && etat.choisie) moteur.viser(etat.choisie);
    // Choix fait dans la liste : on amène à l'écran la carte 3D, ou la fiche de la pièce quand la 3D n'est pas là.
    if (depuisListe && etat.choisie) (viewer.hidden ? $('.ex-panneau') : viewer).scrollIntoView({ block: 'nearest', behavior: reduit ? 'auto' : 'smooth' });
  }

  $$('.ex-puce').forEach((b) => b.addEventListener('click', () => { etat.etape = Number(b.dataset.etape); majInterface(); }));
  $$('.ex-filtre').forEach((b) => b.addEventListener('click', () => { etat.filtres[b.dataset.filtre] = !etat.filtres[b.dataset.filtre]; majInterface(); }));
  $$('.ex-piece').forEach((li) => $('.ex-ref', li).addEventListener('click', () => choisir(li.dataset.ref, { depuisListe: true })));
  majInterface();

  // ---------- 3D ----------
  const repli = (motif) => {
    viewer.hidden = true;
    $('#ex-vues').hidden = true;
    $('#ex-repli').hidden = false;
    if (motif) $('#ex-repli-motif').textContent = motif;
  };
  const webglOk = () => {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  };
  if (webglOk()) charger3d().catch(() => repli('Le modèle 3D n\'a pas pu se charger.'));
  else repli('Ton navigateur ne peut pas afficher la 3D (WebGL absent).');

  // Adresse /explorer/<profil>/?ref=R24 (« voir cette pièce sur la carte ») : la pièce est choisie à l'ouverture.
  // Une référence inconnue est ignorée.
  const demandeeParAdresse = (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase();
  if (toutes.includes(demandeeParAdresse)) choisir(demandeeParAdresse, { depuisListe: true });

  async function charger3d() {
    const texte = $('#ex-chargement-texte');
    texte.textContent = 'Chargement du modèle 3D (quelques Mo)…';
    const { ModelViewerElement } = await import('/js/model-viewer.min.js');
    // Décodeur meshopt servi par le site (sans cela, model-viewer irait le chercher sur un CDN).
    ModelViewerElement.meshoptDecoderLocation = '/js/meshopt_decoder.js';
    const progres = $('#ex-progres');
    mv.addEventListener('progress', (e) => {
      const t = e.detail?.totalProgress ?? 0;
      progres.value = Math.round(t * 100);
      texte.textContent = `Chargement du modèle 3D… ${Math.round(t * 100)} %`;
    });
    mv.addEventListener('error', () => repli('Le modèle 3D n\'a pas pu se charger.'));
    mv.addEventListener('load', () => {
      viewer.dataset.etat = 'pret';
      $('#ex-chargement').hidden = true;
      $('#ex-vues').hidden = false;
      const scene = acces3d(mv);
      moteur = scene ? creerMoteur(scene) : creerMoteurSansScene();
      moteur.appliquer();
      if (etat.choisie) moteur.viser(etat.choisie);
    }, { once: true });
    mv.cameraOrbit = orbiteDepart();
    mv.src = d.glb;
  }

  /**
   * model-viewer ne montre pas les nœuds nommés du modèle : on lit sa scène three.js interne
   * (propriété « scene », version 4.4.0 épinglée). Si elle n'est plus là, la 3D reste utilisable
   * (tourner, zoomer, étiquettes), seule la surbrillance des pièces est retirée.
   */
  function acces3d(el) {
    const sym = Object.getOwnPropertySymbols(el).find((s) => s.description === 'scene');
    const s = sym && el[sym];
    return s && typeof s.traverse === 'function' && typeof s.hitFromPoint === 'function' && typeof s.getNDC === 'function' && typeof s.queueRender === 'function' ? s : null;
  }

  // Aspects allumés : intensité de l'émission. La couleur est écrite une seule fois, dans explorer.css
  // (--lueur-choisie, --lueur-alim…), où la légende la lit aussi. L'estompée se mélange au gris.
  const INTENSITE = { choisie: 1, alim: 0.75, pol: 0.65, cav: 0.7, etape: 0.4 };
  const lueur = (asp) => getComputedStyle(racine).getPropertyValue(`--lueur-${asp}`).trim() || '#ffffff';

  function creerMoteurSansScene() {
    const etiquettes = creerEtiquettes();
    ecouterToucher(null, etiquettes);
    return { appliquer: etiquettes.maj, viser: visee };
  }

  function creerMoteur(scene) {
    // Pièces = nœuds nommés par leur référence ; le reste (carte nue, etc.) sert de fond.
    const meshes = new Map(toutes.map((r) => [r, []]));
    const dansPiece = new Set();
    scene.traverse((o) => {
      if (o.name && meshes.has(o.name)) o.traverse((m) => { if (m.isMesh) { meshes.get(o.name).push(m); dansPiece.add(m); } });
    });
    const fond = [];
    scene.traverse((m) => { if (m.isMesh && !dansPiece.has(m) && m.material && !Array.isArray(m.material) && m.material.emissive) fond.push(m); });
    for (const [r, l] of meshes) meshes.set(r, l.filter((m) => m.material && !Array.isArray(m.material) && m.material.emissive));

    // Une variante de matériau par (matériau d'origine, aspect) : jamais une copie par pièce.
    const origine = new Map();
    const variantes = new Map();
    const variante = (m, asp) => {
      if (!origine.has(m)) origine.set(m, m.material);
      const o = origine.get(m);
      if (!asp) return o;
      let cache = variantes.get(o);
      if (!cache) variantes.set(o, (cache = new Map()));
      let v = cache.get(asp);
      if (!v) {
        v = o.clone();
        if (asp === 'estompee' || asp === 'fond') {
          const gris = o.color.clone().setRGB(0.62, 0.62, 0.6);
          v.color.copy(o.color).lerp(gris, asp === 'fond' ? 0.35 : 0.72);
        } else {
          v.emissive.set(lueur(asp));
          v.emissiveIntensity = INTENSITE[asp];
        }
        cache.set(asp, v);
      }
      return v;
    };

    const etiquettes = creerEtiquettes();
    function appliquer() {
      const a = actif();
      for (const m of fond) m.material = variante(m, a ? 'fond' : null);
      for (const [r, l] of meshes) {
        const asp = aspect(r);
        for (const m of l) m.material = variante(m, asp);
      }
      scene.queueRender();
      etiquettes.maj();
    }

    ecouterToucher(scene, etiquettes);
    return { appliquer, viser: visee };
  }

  // ---------- Toucher la carte ----------
  /** Un toucher court (pas un glisser) choisit l'étiquette touchée, sinon la pièce sous le doigt. */
  function ecouterToucher(scene, etiquettes) {
    let appui = null;
    mv.addEventListener('pointerdown', (e) => { appui = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    mv.addEventListener('pointerup', (e) => {
      const court = appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 8 && performance.now() - appui.t < 700;
      appui = null;
      if (!court) return;
      const etiquette = etiquettes.sous(e.clientX, e.clientY);
      if (etiquette) return choisir(etiquette);
      // Lancer de rayon sur la géométrie, puis remontée jusqu'au nœud qui porte une référence.
      let o = scene && scene.hitFromPoint(scene.getNDC(e.clientX, e.clientY))?.object;
      while (o && !(o.name && d.pieces[o.name])) o = o.parent;
      const ref = o ? o.name : pieceDansBoite(e.clientX, e.clientY);
      if (ref && ref !== etat.choisie) choisir(ref);
    });
  }

  /**
   * Pièce dont la boîte englobante (élargie de 1 mm) est traversée par le rayon du toucher, la plus proche
   * de l'œil. Sert quand le rayon passe entre les broches d'une pièce fine ou creuse (A1, J17, J20…) et ne
   * rencontre que la carte : toucher dans l'emprise de la pièce suffit.
   */
  function pieceDansBoite(x, y) {
    const sol = mv.positionAndNormalFromPoint(x, y)?.position; // point touché sur la carte, repère du modèle
    if (!sol) return null;
    // Œil : l'orbite (theta, phi, rayon) autour de la cible de la caméra.
    const o = mv.getCameraOrbit();
    const c = mv.getCameraTarget();
    const oeil = [c.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta), c.y + o.radius * Math.cos(o.phi), c.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)];
    const dir = [sol.x - oeil[0], sol.y - oeil[1], sol.z - oeil[2]];
    let mieux = null;
    for (const r of toutes) {
      const p = d.pieces[r];
      if (!p.x) continue;
      // Le segment œil → carte traverse-t-il la boîte ? Axe par axe, on garde la part du segment (de t0 à t1) qui est dedans.
      let t0 = 0;
      let t1 = 1;
      for (let i = 0; i < 3 && t0 <= t1; i++) {
        const demi = p.b[i] / 2 + 0.001;
        if (Math.abs(dir[i]) < 1e-9) { if (Math.abs(oeil[i] - p.x[i]) > demi) t1 = -1; continue; }
        const a = (p.x[i] - demi - oeil[i]) / dir[i];
        const b = (p.x[i] + demi - oeil[i]) / dir[i];
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && (!mieux || t0 < mieux.t)) mieux = { r, t: t0 };
    }
    return mieux && mieux.r;
  }

  // ---------- Étiquettes sur la carte : ± ou ⚡ avec le mot, pas seulement une couleur ----------
  const ZONE = 44; // côté minimal, en pixels, de la zone de toucher d'une étiquette
  function creerEtiquettes() {
    const posees = new Map(); // référence → { b : le bouton, cle : ce qu'il affiche }
    /** Pose l'étiquette d'une pièce, ou change celle qui y est déjà (le bouton reste : le focus clavier aussi). */
    const poser = (ref, [classe, html, nom]) => {
      let e = posees.get(ref);
      if (!e) {
        const x = d.pieces[ref].x;
        if (!x) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.slot = `hotspot-${ref}`;
        b.dataset.position = `${x[0]}m ${x[1] + d.pieces[ref].b[1] / 2 + 0.002}m ${x[2]}m`; // 2 mm au-dessus de la pièce
        b.dataset.normal = '0m 1m 0m';
        b.addEventListener('click', () => choisir(ref)); // clavier (Entrée, Espace) ; souris et doigt : voir ecouterToucher
        mv.appendChild(b);
        posees.set(ref, (e = { b, cle: '' }));
      }
      if (e.cle === classe + html) return;
      e.cle = classe + html;
      e.b.className = `ex-etiquette ${classe}`;
      e.b.innerHTML = html;
      e.b.setAttribute('aria-label', nom);
    };
    return {
      maj() {
        const voulues = new Map();
        for (const r of toutes) {
          const x = d.pieces[r];
          // La pièce choisie dit l'essentiel sur la carte : sur téléphone, sa fiche est plus bas dans la page.
          if (r === etat.choisie) voulues.set(r, ['choisie', `<b>${echapper(r)}</b> · ${echapper(x.v)} · étape ${x.e}`, `${r}, ${x.v}, étape ${x.e}. Pièce choisie : appuie pour ne plus la montrer.`]);
          else if (dansPortee(r) && marque(r)) {
            const f = FILTRES[marque(r)];
            voulues.set(r, [f.aspect, `<b aria-hidden="true">${f.signe}</b> ${f.mot} · ${echapper(r)}`, `${r} : voir la pièce`]);
          }
        }
        for (const [r, e] of posees) {
          if (voulues.has(r)) continue;
          // L'étiquette qui a le focus s'en va (pièce lâchée au clavier) : le focus passe à la carte 3D
          // (zone de saisie interne de model-viewer 4.4.0) au lieu de retomber en haut de la page.
          if (e.b === document.activeElement) mv.shadowRoot?.querySelector('.userInput')?.focus({ preventScroll: true });
          e.b.remove();
          posees.delete(r);
        }
        for (const [r, v] of voulues) poser(r, v);
      },
      /** Référence de l'étiquette touchée en (x, y), ou null. Zone de 44 px au moins ; si plusieurs se recouvrent, la plus proche. */
      sous(x, y) {
        let mieux = null;
        for (const [r, { b }] of posees) {
          const c = b.getBoundingClientRect();
          const dx = Math.abs(x - (c.left + c.width / 2));
          const dy = Math.abs(y - (c.top + c.height / 2));
          if (dx > Math.max(c.width, ZONE) / 2 || dy > Math.max(c.height, ZONE) / 2) continue;
          if (!mieux || dx + dy < mieux.d) mieux = { r, d: dx + dy };
        }
        return mieux && mieux.r;
      },
    };
  }

  // ---------- Caméra ----------
  const sauter = () => { if (reduit && typeof mv.jumpCameraToGoal === 'function') mv.jumpCameraToGoal(); };
  function visee(ref) {
    const x = d.pieces[ref].x;
    if (!x) return;
    const o = mv.getCameraOrbit();
    mv.cameraTarget = `${x[0]}m ${x[1]}m ${x[2]}m`;
    mv.cameraOrbit = `${o.theta}rad ${o.phi}rad 0.07m`;
    sauter();
  }
  // Vue de départ, la même pour « Recentrer » : la carte de près (88 %) quand le cadre est large ; toute la carte
  // (« auto », calculé par model-viewer) quand il est presque carré ou plus haut que large, comme sur un téléphone
  // tenu droit, où 88 % rognait la carte à gauche et à droite.
  function orbiteDepart() { return `0deg 28deg ${viewer.clientWidth < 1.25 * viewer.clientHeight ? 'auto' : '88%'}`; }
  const VUES = { dessus: () => '0deg 1deg auto', biais: () => '-25deg 55deg auto', recentrer: orbiteDepart };
  $$('#ex-vues button').forEach((b) => b.addEventListener('click', () => {
    mv.cameraTarget = 'auto auto auto';
    mv.cameraOrbit = VUES[b.dataset.vue]();
    mv.fieldOfView = 'auto';
    sauter();
  }));
}
