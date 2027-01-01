// Mode Explorer : carte en 3D (model-viewer, servi par le site), panneau d'une pièce, surbrillance
// par étape, repérage des pièces polarisées (±) et d'alimentation (⚡).
// Tout marche aussi sans la 3D : la liste HTML des pièces, le panneau et les filtres restent actifs.
// Le modèle ne se charge qu'à l'ouverture de cette page, jamais ailleurs sur le site.

const racine = document.getElementById('explorer');
if (racine) demarrer(racine);

function demarrer(racine) {
  const d = JSON.parse(document.getElementById('donnees-explorer').textContent);
  const $ = (s, r = racine) => r.querySelector(s);
  const $$ = (s, r = racine) => [...r.querySelectorAll(s)];
  const mv = $('#ex-mv');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const etat = { etape: 0, filtres: { p: false, a: false }, choisie: null };
  let scene3d = null; // accès à la scène three.js interne de model-viewer (voir acces3d)
  let moteur = null; // surbrillance des pièces (null tant que le modèle n'est pas chargé)

  // ---------- Panneau de la pièce choisie ----------
  const echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function remplirPanneau() {
    const cible = $('#ex-panneau');
    const ref = etat.choisie;
    if (!ref) {
      cible.innerHTML = '<p class="ex-vide">Touche une pièce sur la carte ou dans la liste.</p>';
      return;
    }
    const x = d.pieces[ref];
    const e = d.etapes.find((s) => s.n === x.e);
    const marques = [];
    if (x.p) marques.push(`<p class="ex-marque pol"><b aria-hidden="true">±</b> <b>Pièce polarisée :</b> le sens compte.</p><p class="ex-sens"><b>Sens :</b> ${echapper(x.s)}</p>`);
    if (x.a) {
      const entree = ref === 'J1' || ref === 'J2' ? ' Selon l\'entrée 5 V que tu utilises (réglage de départ du mode Souder).' : '';
      marques.push(`<p class="ex-marque alim"><b aria-hidden="true">⚡</b> <b>Touche à l'alimentation.</b>${entree}</p>`);
    }
    if (!x.x) marques.push('<p class="ex-marque hors">Cette pièce n\'est pas dessinée dans le modèle 3D (elle se pose quand même, voir le guide).</p>');
    cible.innerHTML = `
      <p class="ex-ref-gros">${echapper(ref)}</p>
      <p class="ex-valeur">${echapper(x.v)}${x.t ? ` <span class="ex-tol ${x.tp ? 'tol-precis' : 'tol-tolerant'}">(${echapper(x.t)})</span>` : ''}</p>
      ${x.al ? `<details class="alt ex-alt"><summary>Alternatives</summary><p>${echapper(x.al)}</p></details>` : ''}
      <p class="ex-role-panneau">${x.r}</p>
      ${marques.join('')}
      <p class="ex-etape-panneau">Se pose à l'<b>étape ${x.e}</b>${e ? ` · ${echapper(e.titre)}` : ''}.</p>
      <p class="ex-liens"><a class="btn" href="/souder/${d.id}/">Souder ${echapper(d.nom)}</a> <a class="btn" href="/guide/${d.id}/#etape-${x.e}">Voir l'étape dans le guide</a></p>`;
  }

  // ---------- Quelles pièces sont « allumées » ----------
  const toutes = Object.keys(d.pieces);
  const filtresActifs = () => etat.filtres.p || etat.filtres.a;
  const dansPortee = (r) => !etat.etape || d.pieces[r].e === etat.etape;
  const marquee = (r) => (etat.filtres.p && d.pieces[r].p) || (etat.filtres.a && d.pieces[r].a);
  const actif = () => etat.etape > 0 || filtresActifs();
  /** Aspect d'une pièce : 'choisie', 'alim', 'pol', 'etape', 'estompee' ou null (aspect normal). */
  function aspect(r) {
    if (r === etat.choisie) return 'choisie';
    if (!actif()) return null;
    if (!dansPortee(r)) return 'estompee';
    if (marquee(r)) return etat.filtres.a && d.pieces[r].a ? 'alim' : 'pol';
    return etat.etape ? 'etape' : 'estompee';
  }
  const visibleDansListe = (r) => dansPortee(r) && (!filtresActifs() || marquee(r) || r === etat.choisie);

  // ---------- Liste HTML, boutons, compteur ----------
  function majInterface() {
    $$('.ex-puce').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.etape) === etat.etape)));
    $$('.ex-filtre').forEach((b) => b.setAttribute('aria-pressed', String(etat.filtres[b.dataset.filtre])));
    let visibles = 0;
    $$('.ex-piece').forEach((li) => {
      const v = visibleDansListe(li.dataset.ref);
      li.hidden = !v;
      if (v) visibles += 1;
      const b = $('.ex-ref', li);
      b.setAttribute('aria-pressed', String(li.dataset.ref === etat.choisie));
      li.classList.toggle('choisie', li.dataset.ref === etat.choisie);
    });
    $$('.ex-groupe').forEach((g) => (g.hidden = !$$('.ex-piece:not([hidden])', g).length));
    const morceaux = [];
    if (etat.etape) morceaux.push(`étape ${etat.etape} (${d.etapes.find((s) => s.n === etat.etape).titre})`);
    if (etat.filtres.p) morceaux.push('pièces polarisées');
    if (etat.filtres.a) morceaux.push('pièces d\'alimentation');
    $('#ex-compte').textContent = actif() ? `${visibles} pièce${visibles > 1 ? 's' : ''} : ${morceaux.join(', ')}.` : `Toutes les pièces (${toutes.length}).`;
    remplirPanneau();
    if (moteur) moteur.appliquer();
  }

  function choisir(ref, { depuisListe = false } = {}) {
    etat.choisie = ref === etat.choisie ? null : ref;
    majInterface();
    if (moteur && etat.choisie) moteur.viser(etat.choisie);
    if (depuisListe && etat.choisie && mv.offsetParent) $('#ex-viewer').scrollIntoView({ block: 'nearest', behavior: reduit ? 'auto' : 'smooth' });
  }

  $$('.ex-puce').forEach((b) => b.addEventListener('click', () => { etat.etape = Number(b.dataset.etape); majInterface(); }));
  $$('.ex-filtre').forEach((b) => b.addEventListener('click', () => { etat.filtres[b.dataset.filtre] = !etat.filtres[b.dataset.filtre]; majInterface(); }));
  $$('.ex-piece').forEach((li) => $('.ex-ref', li).addEventListener('click', () => choisir(li.dataset.ref, { depuisListe: true })));
  majInterface();

  // ---------- 3D ----------
  const viewer = $('#ex-viewer');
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
  if (!webglOk()) return repli('Ton navigateur ne peut pas afficher la 3D (WebGL absent).');

  charger3d().catch(() => repli('Le modèle 3D n\'a pas pu se charger.'));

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
      scene3d = acces3d(mv);
      moteur = scene3d ? creerMoteur(scene3d) : creerMoteurSansScene();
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

  // Aspects : [couleur d'émission, intensité] ; l'estompée se mélange au gris.
  const EMISSION = { choisie: ['#00e5ff', 1], alim: ['#ff3d2e', 0.75], pol: ['#ff9100', 0.65], etape: ['#2f80ed', 0.4] };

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
          v.emissive.set(EMISSION[asp][0]);
          v.emissiveIntensity = EMISSION[asp][1];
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
          else if (filtresActifs() && dansPortee(r) && marquee(r)) {
            const alim = etat.filtres.a && x.a;
            voulues.set(r, [alim ? 'alim' : 'pol', alim ? `<b aria-hidden="true">⚡</b> alim · ${echapper(r)}` : `<b aria-hidden="true">±</b> sens · ${echapper(r)}`, `${r} : voir la pièce`]);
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
