// Mode Explorer (3D) dans un vrai navigateur, sous la CSP réelle de deploy/.htaccess.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];
// La CSP finale vient de deploy/.htaccess (jamais recopiée ici) et est injectée par une route.
const CSP = readFileSync(join(RACINE, 'deploy/.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
let serveur, base, navigateur;

before(async () => {
  serveur = createServer(async (req, res) => {
    let f = join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'content-security-policy': CSP });
      res.end(await readFile(f));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  navigateur = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** Page neuve ; à la fin du test, aucune erreur console, aucune erreur JavaScript, aucune requête échouée. */
async function page(t, options = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(`pageerror : ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });
  p.on('requestfailed', (r) => erreurs.push(`requête échouée : ${r.url()}`));
  p.on('response', (r) => { if (r.status() >= 400) erreurs.push(`HTTP ${r.status()} : ${r.url()}`); });
  p.requetes = [];
  p.on('request', (r) => p.requetes.push(r.url()));
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur console (CSP comprise)');
    await ctx.close();
  });
  return p;
}
const pret = (p) => p.locator('#ex-viewer[data-etat="pret"]').waitFor({ timeout: 60000 });
/** Scène three.js de model-viewer (voir acces3d dans explorer.js). */
const SCENE = `(() => { const el = document.querySelector('model-viewer'); return el[Object.getOwnPropertySymbols(el).find((s) => s.description === 'scene')]; })()`;

test('/explorer/ : les quatre profils, et aucun modèle 3D chargé', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/explorer/`);
  for (const id of PROFILS) assert.equal(await p.locator(`a.tuile[href="/explorer/${id}/"]`).count(), 1, id);
  assert.ok(!p.requetes.some((u) => /\.glb|model-viewer/.test(u)), 'rien de 3D chargé sur le choix du profil');
});

test('Souder, Imprimer et l\'accueil ne chargent jamais la 3D', async (t) => {
  const p = await page(t);
  for (const url of ['/', '/souder/', '/souder/msp1/?carte=7', '/imprimer/', '/guide/msp1/']) {
    await p.goto(`${base}${url}`);
    await p.waitForLoadState('networkidle');
  }
  assert.ok(!p.requetes.some((u) => /\.glb|model-viewer|meshopt/.test(u)), 'ni GLB, ni model-viewer, ni décodeur');
});

for (const id of PROFILS) {
  test(`${id} : le modèle se charge sous la CSP, la liste HTML est complète`, async (t) => {
    const p = await page(t);
    await p.goto(`${base}/explorer/${id}/`);
    await pret(p);
    const donnees = await p.evaluate(() => JSON.parse(document.getElementById('donnees-explorer').textContent));
    assert.equal(await p.locator('.ex-piece').count(), donnees.quantite, 'une ligne par pièce posée');
    assert.equal(await p.locator('#ex-chargement').isVisible(), false, 'indicateur de chargement retiré');
    // L'adresse du GLB porte le début de son empreinte : un modèle réimporté n'est jamais servi depuis le cache.
    const empreinte = createHash('sha256').update(readFileSync(join(SITE, 'modeles', `n3u-${id}.glb`))).digest('hex');
    assert.equal(donnees.glb, `/modeles/n3u-${id}.glb?v=${empreinte.slice(0, 8)}`);
    assert.ok(p.requetes.includes(`${base}${donnees.glb}`), 'GLB du profil demandé, à cette adresse');
    assert.ok(p.requetes.some((u) => u.endsWith('/js/meshopt_decoder.js')), 'décodeur meshopt servi par le site');
    assert.ok(!p.requetes.some((u) => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')), 'aucune requête hors du site');
    assert.equal(await p.locator('model-viewer[auto-rotate]').count(), 0, 'pas de rotation automatique');
  });
}

test('msp1 : choisir une étape puis une pièce, panneau, surbrillance 3D', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('.ex-puce[data-etape="1"]').click();
  assert.equal(await p.locator('.ex-puce[data-etape="1"]').getAttribute('aria-pressed'), 'true');
  const visibles = await p.locator('.ex-piece:not([hidden])').evaluateAll((l) => l.map((e) => e.dataset.ref));
  assert.ok(visibles.includes('D5') && !visibles.includes('C1'), 'la liste se limite à l\'étape 1');
  assert.match(await p.locator('#ex-compte').innerText(), /27 pièces/);

  await p.locator('.ex-piece[data-ref="D5"] .ex-ref').click();
  const panneau = await p.locator('#ex-panneau').innerText();
  assert.match(panneau, /D5/);
  assert.match(panneau, /1N5822/);
  assert.match(panneau, /Pièce polarisée/, 'le mot, pas seulement une couleur');
  assert.match(panneau, /Sens :/);
  assert.match(panneau, /Touche à l'alimentation/);
  assert.match(panneau, /étape 1/);
  assert.equal(await p.locator('#ex-panneau a[href="/souder/msp1/"]').count(), 1);
  assert.equal(await p.locator('#ex-panneau a[href="/guide/msp1/#etape-1"]').count(), 1);
  assert.equal(await p.locator('.ex-etiquette.choisie').count(), 1, 'étiquette sur la pièce choisie');

  // La surbrillance est bien dans la scène 3D : D5 émet en cyan, une pièce hors étape est estompée.
  const etats = await p.evaluate(`(() => {
    const scene = ${SCENE};
    const lire = (nom) => { let m; scene.traverse((o) => { if (!m && o.name === nom) o.traverse((x) => { if (!m && x.isMesh) m = x.material; }); }); return m; };
    const d5 = lire('D5'), c1 = lire('C1'), r20 = lire('R20');
    return { d5: d5.emissive.getHexString(), r20: r20.emissive.getHexString(), c1: c1.emissive.getHexString(), c1couleur: c1.color.getHexString() };
  })()`);
  assert.notEqual(etats.d5, '000000', 'D5 allumée');
  assert.notEqual(etats.r20, '000000', 'R20 (même étape) allumée');
  assert.notEqual(etats.d5, etats.r20, 'la pièce choisie n\'a pas la couleur des autres pièces de l\'étape');
  assert.equal(etats.c1, '000000', 'C1 (étape 7) n\'est pas allumée');

  // Retour à « Toutes » : plus rien d'estompé ni d'allumé hors pièce choisie. C1 retrouve sa couleur d'origine,
  // qu'elle avait perdue (mélangée au gris) tant qu'une étape était allumée.
  await p.locator('.ex-puce[data-etape="0"]').click();
  const apres = await p.evaluate(`(() => {
    const lire = (nom) => { let m; ${SCENE}.traverse((o) => { if (!m && o.name === nom) o.traverse((x) => { if (!m && x.isMesh) m = x.material; }); }); return m; };
    return { r20: lire('R20').emissive.getHexString(), c1couleur: lire('C1').color.getHexString() };
  })()`);
  assert.equal(apres.r20, '000000');
  assert.notEqual(etats.c1couleur, apres.c1couleur, 'une pièce hors étape était estompée');
});

test('msp1 : repérer polarisées et alimentation, avec l\'éclair et le mot', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('.ex-filtre[data-filtre="p"]').click();
  assert.equal(await p.locator('.ex-piece:not([hidden])').count(), 12);
  assert.ok((await p.locator('.ex-etiquette.pol').first().innerText()).toLowerCase().includes('sens'), 'étiquette « ± sens · réf »');
  assert.ok((await p.locator('.ex-etiquette.pol').first().innerText()).includes('±'));
  await p.locator('.ex-filtre[data-filtre="p"]').click();
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  assert.equal(await p.locator('.ex-piece:not([hidden])').count(), 21);
  const alim = await p.locator('.ex-etiquette.alim').first().innerText();
  assert.match(alim, /⚡/);
  assert.match(alim, /alim/);
  assert.equal(await p.locator('.ex-piece[data-ref="J1"] .ex-marque.alim').innerText().then((t) => /Alimentation/.test(t) && /⚡/.test(t)), true, 'liste : éclair et mot');
});

/** Position écran (client) du centre du dessus d'une pièce : une étiquette invisible sert de repère de projection. */
const positionEcran = (p, ref) => p.evaluate(async (r) => {
  const mv = document.querySelector('model-viewer');
  const d = JSON.parse(document.getElementById('donnees-explorer').textContent);
  const [x, y, z] = d.pieces[r].x;
  const rep = document.createElement('div');
  rep.slot = 'hotspot-repere';
  rep.dataset.position = `${x}m ${y + d.pieces[r].b[1] / 2}m ${z}m`;
  rep.style.pointerEvents = 'none';
  mv.appendChild(rep);
  await new Promise((ok) => setTimeout(ok, 600));
  const c = mv.queryHotspot('hotspot-repere').canvasPosition;
  rep.remove();
  const b = mv.getBoundingClientRect();
  return { x: b.left + c.x, y: b.top + c.y };
}, ref);

test('msp1 : toucher une pièce sur la carte la choisit ; un glisser ne choisit rien', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('#ex-vues [data-vue="dessus"]').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  const point = await positionEcran(p, 'C1');
  await p.mouse.click(point.x, point.y);
  assert.match(await p.locator('#ex-panneau').innerText(), /C1\b/);

  // Choisir R24 dans la liste, revenir à la vue de dessus, puis glisser en partant de C1.
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  await p.locator('#ex-vues [data-vue="dessus"]').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  const depart = await positionEcran(p, 'C1');
  await p.mouse.move(depart.x, depart.y);
  await p.mouse.down();
  await p.mouse.move(depart.x + 80, depart.y + 10, { steps: 6 });
  await p.mouse.up();
  assert.match(await p.locator('#ex-panneau').innerText(), /R24/, 'après un glisser, la pièce choisie n\'a pas changé');
});

test('sans WebGL : repli lisible, liste et panneau toujours utilisables', async (t) => {
  const p = await page(t);
  await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await p.goto(`${base}/explorer/msp1/`);
  await p.locator('#ex-repli').waitFor({ state: 'visible' });
  assert.equal(await p.locator('#ex-viewer').isVisible(), false);
  assert.equal(await p.locator('#ex-repli a[href="/souder/msp1/"]').count(), 1, 'lien vers Souder');
  assert.equal(await p.locator('#ex-repli a[href="/guide/msp1/"]').count(), 1, 'lien vers le guide');
  assert.ok(!p.requetes.some((u) => /\.glb|model-viewer/.test(u)), 'on ne télécharge pas 3 Mo pour rien');
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  assert.match(await p.locator('#ex-panneau').innerText(), /R24/);
  // Sans la carte 3D, c'est la fiche de la pièce choisie qui vient à l'écran (elle est tout en haut de la page).
  await p.waitForFunction(() => { const r = document.querySelector('#ex-panneau .ex-ref-gros').getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }, null, { timeout: 5000 });
});

test('accessibilité : cibles de 44 px, noms accessibles, rôle de chaque pièce en texte', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  for (const sel of ['.ex-puce', '.ex-filtre', '.ex-vues button', '.ex-ref', '.ex-fiche', '.ex-liens .btn']) {
    const boites = await p.locator(sel).evaluateAll((l) => l.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    assert.ok(boites.length, sel);
    for (const [w, h] of boites) assert.ok(w >= 44 && h >= 44, `${sel} : ${w}×${h} px`);
  }
  assert.ok((await p.locator('model-viewer').getAttribute('alt')).length > 20, 'alt du modèle 3D');
  const sansRole = await p.locator('.ex-piece').evaluateAll((l) => l.filter((e) => !e.querySelector('.ex-role').textContent.trim()).map((e) => e.dataset.ref));
  assert.deepEqual(sansRole, [], 'chaque pièce a son rôle en texte'); // le même que Souder : scripts/controles/fiches.mjs et tests/fiches.test.mjs
  assert.equal(await p.locator('.ex-piece[data-ref="H1"] .ex-marque.hors').count(), 1, 'H1 : dit qu\'elle n\'est pas dans le modèle');
});

test('prefers-reduced-motion : aucune animation de caméra', async (t) => {
  const p = await page(t, { reducedMotion: 'reduce' });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  assert.equal(await p.locator('model-viewer[auto-rotate]').count(), 0);
  await p.locator('#ex-vues [data-vue="biais"]').click();
  const orbite = await p.evaluate(() => { const o = document.querySelector('model-viewer').getCameraOrbit(); return Math.round((o.phi * 180) / Math.PI); });
  assert.equal(orbite, 55, 'la caméra est arrivée tout de suite');
});

// ---------- Habillage : la liste, les marques et l'en-tête ----------

/** Page sans WebGL : la liste et les réglages s'essaient sans attendre le modèle 3D. */
async function pageSans3d(t, options = {}) {
  const p = await page(t, options);
  await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  return p;
}

test('les marques « Polarisée » et « Alimentation » restent dans leur carte, de 320 à 1280 px, sur les quatre profils', async (t) => {
  const p = await pageSans3d(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/explorer/${id}/`);
    for (const largeur of [320, 390, 768, 1024, 1280]) {
      await p.setViewportSize({ width: largeur, height: 800 });
      const mesure = await p.evaluate(() => ({
        page: document.documentElement.scrollWidth - window.innerWidth,
        sorties: [...document.querySelectorAll('.ex-piece')].filter((li) => {
          const c = li.getBoundingClientRect();
          return [...li.children].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > c.right + 0.5 || r.left < c.left - 0.5); });
        }).map((li) => li.dataset.ref),
      }));
      assert.ok(mesure.page <= 0, `${id} à ${largeur} px : la page déborde de ${mesure.page} px`);
      assert.deepEqual(mesure.sorties, [], `${id} à ${largeur} px : rien ne sort de la carte d'une pièce`);
    }
  }
});

test('le logo de l\'en-tête garde son habillage sur /explorer/ et /explorer/<profil>/', async (t) => {
  const p = await pageSans3d(t);
  const lire = () => p.evaluate(() => {
    const m = getComputedStyle(document.querySelector('.entete .marque'));
    return { marge: m.margin, retrait: m.padding, graisse: getComputedStyle(document.querySelector('.entete .marque span span')).fontWeight };
  });
  await p.goto(`${base}/imprimer/`);
  const reference = await lire();
  for (const url of ['/explorer/', '/explorer/msp1/']) {
    await p.goto(`${base}${url}`);
    assert.deepEqual(await lire(), reference, `${url} : même logo que sur les autres pages`);
  }
});

/** Contraste (WCAG) entre la couleur du texte et le fond d'un élément, lus dans la page. */
const contraste = (p, selecteur) => p.locator(selecteur).first().evaluate((e) => {
  const lum = (c) => {
    const [r, v, b] = c.match(/[\d.]+/g).slice(0, 3).map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * v + 0.0722 * b;
  };
  const s = getComputedStyle(e);
  const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
});

test('contrastes d\'au moins 4,5 : puce d\'étape active, filtres actifs, marques de la liste', async (t) => {
  const p = await pageSans3d(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/explorer/${id}/`);
    await p.locator('.ex-filtre[data-filtre="p"]').click();
    await p.locator('.ex-filtre[data-filtre="a"]').click();
    for (const sel of ['.ex-puce[aria-pressed="true"]', '.ex-filtre[data-filtre="p"]', '.ex-filtre[data-filtre="a"]', '.ex-piece:not([hidden]) .ex-marque.pol', '.ex-piece:not([hidden]) .ex-marque.alim']) {
      const c = await contraste(p, sel);
      assert.ok(c >= 4.5, `${id} ${sel} : contraste ${c.toFixed(2)}`);
    }
  }
});

test('titres d\'étape entiers dans les puces, au téléphone comme sur grand écran', async (t) => {
  const p = await pageSans3d(t);
  for (const largeur of [390, 1280]) {
    await p.setViewportSize({ width: largeur, height: 800 });
    for (const id of PROFILS) {
      await p.goto(`${base}/explorer/${id}/`);
      const coupes = await p.locator('.ex-puce small').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      assert.deepEqual(coupes, [], `${id} à ${largeur} px : aucun titre coupé`);
      const debord = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(debord <= 0, `${id} à ${largeur} px : la page ne déborde pas`);
    }
  }
});

// ---------- Étiquettes posées sur la carte 3D ----------

/** Étiquettes posées dans le cadre 3D (centre, taille, référence, opacité). */
const etiquettesDansCadre = (p, selecteur) => p.evaluate((sel) => {
  const v = document.querySelector('#ex-viewer').getBoundingClientRect();
  return [...document.querySelectorAll(sel)].map((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.width, h: r.height, ref: e.slot.replace('hotspot-', ''), opacite: getComputedStyle(e).opacity };
  }).filter((c) => c.x > v.left + 30 && c.x < v.right - 30 && c.y > v.top + 30 && c.y < v.bottom - 30);
}, selecteur);

test('msp1 : une étiquette posée sur la carte se clique, bien visible, avec une zone de 44 px', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('#ex-vues [data-vue="dessus"]').click();
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  const [cible] = await etiquettesDansCadre(p, '.ex-etiquette.alim');
  assert.ok(cible, 'une étiquette ⚡ est visible dans le cadre');
  assert.equal(cible.opacite, '1', 'étiquette à pleine opacité quand elle fait face');
  await p.mouse.click(cible.x, cible.y);
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), cible.ref, 'le clic sur l\'étiquette choisit sa pièce');

  // L'étiquette de la pièce choisie dit l'essentiel, et sa zone de toucher fait 44 px au moins.
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  assert.equal((await p.locator('.ex-etiquette.choisie').innerText()).replace(/\s+/g, ' '), 'R24 · 4,7 kΩ · étape 1');
  let [c] = await etiquettesDansCadre(p, '.ex-etiquette.choisie');
  assert.ok(c, 'étiquette de R24 dans le cadre');
  assert.ok(c.h < 44, 'l\'étiquette est plus petite que sa zone de toucher');
  // Un glisser qui part de l'étiquette fait tourner la carte, sans lâcher la pièce.
  const theta = () => p.evaluate(() => document.querySelector('model-viewer').getCameraOrbit().theta);
  const avant = await theta();
  await p.mouse.move(c.x, c.y);
  await p.mouse.down();
  await p.mouse.move(c.x + 70, c.y, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(800);
  assert.notEqual(await theta(), avant, 'la carte a tourné');
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), 'R24', 'la pièce est toujours choisie');
  [c] = await etiquettesDansCadre(p, '.ex-etiquette.choisie');
  await p.mouse.click(c.x, c.y - 21);
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').count(), 0, 'zone de toucher de 44 px : un clic à 21 px du centre lâche la pièce');
});

test('msp1 au téléphone : toucher une étiquette posée sur la carte choisit sa pièce', async (t) => {
  const p = await page(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  await p.locator('.ex-filtre[data-filtre="p"]').click();
  await p.locator('#ex-vues [data-vue="dessus"]').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  const [cible] = await etiquettesDansCadre(p, '.ex-etiquette.pol');
  assert.ok(cible, 'une étiquette ± est visible dans le cadre');
  await p.touchscreen.tap(cible.x, cible.y);
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), cible.ref);
});

test('clavier : Entrée sur une étiquette garde le focus dans la carte ; model-viewer parle français', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  // Étiquette ⚡ : Entrée choisit la pièce, le focus reste sur son étiquette.
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  const ref = await p.locator('.ex-etiquette.alim').first().evaluate((e) => { e.focus(); return e.slot.replace('hotspot-', ''); });
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), ref);
  assert.deepEqual(await p.evaluate(() => [document.activeElement.slot, document.activeElement.className]), [`hotspot-${ref}`, 'ex-etiquette choisie'], 'le focus est resté sur l\'étiquette');
  // Étiquette de la pièce choisie, sans filtre : Entrée la lâche, le focus passe à la carte 3D.
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  await p.locator('.ex-etiquette.choisie').focus();
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').count(), 0, 'pièce lâchée');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'ex-mv', 'le focus n\'est pas retombé en haut de la page');

  const nom = await p.evaluate(() => document.querySelector('model-viewer').shadowRoot.querySelector('.userInput').getAttribute('aria-label'));
  assert.match(nom, /Souris, doigt ou flèches du clavier/);
  assert.doesNotMatch(nom, /Use mouse/);
  await p.keyboard.press('ArrowUp');
  await p.waitForFunction(() => /^Vue /.test(document.querySelector('model-viewer').shadowRoot.querySelector('#status').textContent), null, { timeout: 5000 });
});

// ---------- Toucher une pièce fine ou creuse, cadrage de départ ----------

test('msp1 : toucher au milieu d\'une pièce creuse ou fine (A1, J17, J20) la choisit ; la carte nue ne choisit rien', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  for (const vue of ['recentrer', 'dessus']) {
    for (const ref of ['A1', 'J17', 'J20']) {
      await p.locator(`#ex-vues [data-vue="${vue}"]`).click();
      await p.waitForTimeout(1500);
      await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
      const point = await positionEcran(p, ref);
      await p.mouse.click(point.x, point.y);
      assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText().catch(() => ''), ref, `vue « ${vue} » : toucher le milieu de ${ref}`);
    }
  }
  // Un coin de carte sans pièce : rien ne change.
  await p.locator('#ex-vues [data-vue="dessus"]').click();
  await p.waitForTimeout(1500);
  await p.locator('#ex-viewer').scrollIntoViewIfNeeded();
  const vide = await p.evaluate(async () => {
    const mv = document.querySelector('model-viewer');
    const d = JSON.parse(document.getElementById('donnees-explorer').textContent);
    const c = mv.getBoundingBoxCenter();
    const t = mv.getDimensions();
    // Point de la carte le plus loin de toute pièce (quadrillage de 2 mm), à 3 mm au moins du bord.
    let mieux = null;
    for (let x = c.x - t.x / 2 + 0.003; x < c.x + t.x / 2 - 0.003; x += 0.002) {
      for (let z = c.z - t.z / 2 + 0.003; z < c.z + t.z / 2 - 0.003; z += 0.002) {
        const ecart = Math.min(...Object.values(d.pieces).filter((q) => q.x).map((q) => Math.max(Math.abs(x - q.x[0]) - q.b[0] / 2, Math.abs(z - q.x[2]) - q.b[2] / 2)));
        if (!mieux || ecart > mieux.ecart) mieux = { x, z, ecart };
      }
    }
    const rep = document.createElement('div');
    rep.slot = 'hotspot-vide';
    rep.dataset.position = `${mieux.x}m 0m ${mieux.z}m`;
    rep.style.pointerEvents = 'none';
    mv.appendChild(rep);
    await new Promise((ok) => setTimeout(ok, 600));
    const q = mv.queryHotspot('hotspot-vide').canvasPosition;
    rep.remove();
    const b = mv.getBoundingClientRect();
    return { x: b.left + q.x, y: b.top + q.y, ecart: mieux.ecart };
  });
  assert.ok(vide.ecart > 0.004, `un endroit de la carte à plus de 4 mm de toute pièce existe (${(vide.ecart * 1000).toFixed(1)} mm)`);
  await p.mouse.click(vide.x, vide.y);
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), 'J20', 'toucher la carte nue ne change pas la pièce choisie');
});

/** Bords (en pixels du cadre) de la boîte englobante de la carte entière, projetée à l'écran. */
const bordsCarte = (p) => p.evaluate(async () => {
  const mv = document.querySelector('model-viewer');
  const c = mv.getBoundingBoxCenter();
  const t = mv.getDimensions();
  const reps = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const e = document.createElement('div');
    e.slot = `hotspot-coin${reps.length}`;
    e.dataset.position = `${c.x + (sx * t.x) / 2}m ${c.y + (sy * t.y) / 2}m ${c.z + (sz * t.z) / 2}m`;
    e.style.pointerEvents = 'none';
    mv.appendChild(e);
    reps.push(e);
  }
  await new Promise((ok) => setTimeout(ok, 600));
  const pts = reps.map((e) => { const q = mv.queryHotspot(e.slot).canvasPosition; e.remove(); return q; });
  return { gauche: Math.min(...pts.map((q) => q.x)), droite: Math.max(...pts.map((q) => q.x)), haut: Math.min(...pts.map((q) => q.y)), bas: Math.max(...pts.map((q) => q.y)), l: mv.clientWidth, h: mv.clientHeight };
});

for (const [l, h] of [[390, 844], [360, 800], [1280, 800]]) {
  test(`${l}×${h} : la carte entière tient dans le cadre au chargement et après « Recentrer »`, async (t) => {
    const p = await page(t, { viewport: { width: l, height: h } });
    await p.goto(`${base}/explorer/msp1/`);
    await pret(p);
    await p.waitForTimeout(800);
    const dedans = (b, quand) => assert.ok(b.gauche >= 0 && b.droite <= b.l && b.haut >= 0 && b.bas <= b.h, `${quand} : carte de ${Math.round(b.gauche)} à ${Math.round(b.droite)} px dans un cadre de ${b.l} px`);
    const depart = await bordsCarte(p);
    dedans(depart, 'au chargement');
    await p.locator('#ex-vues [data-vue="biais"]').click();
    await p.waitForTimeout(1200);
    await p.locator('#ex-vues [data-vue="recentrer"]').click();
    await p.waitForTimeout(2000);
    const retour = await bordsCarte(p);
    dedans(retour, 'après « Recentrer »');
    assert.ok(Math.abs(retour.gauche - depart.gauche) < 3 && Math.abs(retour.droite - depart.droite) < 3, '« Recentrer » redonne la vue de départ');
    if (l < 560) assert.ok(depart.h <= h * 0.45, `cadre moins haut sur téléphone (${depart.h} px)`);
  });
}

// ---------- Panneau, liste, filtres, liens vers les autres pages ----------

test('compteur juste quand la pièce choisie n\'a pas la marque du filtre ; le panneau n\'est pas réécrit par un filtre', async (t) => {
  const p = await pageSans3d(t);
  await p.goto(`${base}/explorer/msp1/`);
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  await p.locator('#ex-panneau details.ex-alt summary').click();
  await p.locator('#ex-panneau').evaluate((e) => { e.dataset.temoin = '1'; e.firstElementChild.dataset.temoin = '1'; });
  await p.locator('.ex-filtre[data-filtre="p"]').click();
  assert.match(await p.locator('#ex-compte').innerText(), /^12 pièces : pièces polarisées\.$/, 'R24, choisie mais pas polarisée, n\'est pas comptée');
  assert.equal(await p.locator('.ex-piece:not([hidden])').count(), 13, 'elle reste dans la liste');
  assert.equal(await p.locator('#ex-panneau details.ex-alt').evaluate((e) => e.open), true, '« Alternatives » reste ouvert');
  assert.equal(await p.locator('#ex-panneau > [data-temoin]').count(), 1, 'le panneau n\'a pas été réécrit');
  await p.locator('.ex-puce[data-etape="7"]').click();
  assert.match(await p.locator('#ex-compte').innerText(), /^\d+ pièces? : étape 7 \(Condensateurs électrolytiques\), pièces polarisées\.$/);
  assert.equal(await p.locator('#ex-panneau > [data-temoin]').count(), 1, 'ni par le choix d\'une étape');
});

test('étiquettes de preuve en pastille dans la liste et le panneau, comme dans les fiches', async (t) => {
  const p = await pageSans3d(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/explorer/${id}/`);
    // Liste (rendue par le site) et panneau (rendu dans le navigateur) écrivent la tolérance de la même façon.
    const ecarts = await p.evaluate(() => {
      const out = [];
      for (const li of document.querySelectorAll('.ex-piece')) {
        const liste = li.querySelector('.ex-tol');
        li.querySelector('.ex-ref').click();
        const panneau = document.querySelector('#ex-panneau .ex-tol');
        if (!!liste !== !!panneau || (liste && liste.innerHTML !== panneau.innerHTML)) out.push(li.dataset.ref);
        if (/\[|\]/.test(document.querySelector('#ex-panneau').textContent) || /\[|\]/.test(li.textContent)) out.push(`${li.dataset.ref} : crochets`);
      }
      return out;
    });
    assert.deepEqual(ecarts, [], `${id} : même tolérance dans la liste et le panneau, sans crochets`);
  }
  await p.goto(`${base}/explorer/n3pp/`);
  assert.equal(await p.locator('.ex-piece[data-ref="C1"] .ex-tol .preuve').innerText(), 'estimé');
  await p.locator('.ex-piece[data-ref="A1"] .ex-ref').click();
  assert.equal(await p.locator('#ex-panneau .ex-alt .preuve').textContent(), 'mesuré', 'alternatives : étiquette de preuve');
  assert.equal(await p.locator('#ex-panneau .ex-alt mark.a-verifier').textContent(), 'à vérifier', 'alternatives : « à vérifier » surligné');
  // H1, trou de fixation : une seule phrase sur le modèle 3D, sans « elle se pose quand même ».
  await p.locator('.ex-piece[data-ref="H1"] .ex-ref').click();
  assert.equal(await p.locator('#ex-panneau .ex-marque.hors').innerText(), 'Cette pièce n\'est pas dessinée dans le modèle 3D.');
});

test('panneau : lien vers la fiche, et pour un cavalier vers sa ligne du plan des cavaliers', async (t) => {
  const p = await pageSans3d(t);
  await p.goto(`${base}/explorer/msp1/`);
  assert.equal(await p.locator('.intro-explorer a[href="/cavaliers/msp1/"]').count(), 1, 'lien vers le plan des cavaliers dans l\'introduction');
  await p.locator('.ex-piece[data-ref="R24"] .ex-ref').click();
  assert.equal(await p.locator('#ex-panneau a.btn[href="/piece/msp1/R24/"]').textContent(), 'Fiche de R24');
  assert.equal((await p.request.get(`${base}/piece/msp1/R24/`)).status(), 200);
  assert.equal(await p.locator('#ex-panneau a[href^="/cavaliers/"]').count(), 0, 'R24 n\'est pas un cavalier');
  await p.locator('.ex-piece[data-ref="JP12"] .ex-ref').click();
  await p.locator('#ex-panneau a[href="/cavaliers/msp1/#cav-JP12"]').click();
  await p.waitForURL(`${base}/cavaliers/msp1/#cav-JP12`);
  assert.equal(await p.locator('#cav-JP12').count(), 1, 'la ligne de JP12 existe sur le plan des cavaliers');
  // J1 et J2 : « selon l'entrée » seulement sur les profils qui posent la question au départ du mode Souder.
  const entrees = {};
  for (const id of PROFILS) {
    await p.goto(`${base}/explorer/${id}/`);
    await p.locator('.ex-piece[data-ref="J1"] .ex-ref').click();
    entrees[id] = /Selon l'entrée 5 V/.test(await p.locator('#ex-panneau .ex-marque.alim').innerText());
    const souder = await p.evaluate(async (u) => JSON.parse(new DOMParser().parseFromString(await (await fetch(u)).text(), 'text/html').getElementById('donnees-souder').textContent), `/souder/${id}/`);
    assert.equal(entrees[id], (souder.entree.options || []).some((o) => o.alim.includes('J1')), `${id} : J1 dépend du réglage de départ de Souder, ou non`);
  }
  assert.ok(Object.values(entrees).includes(true) && Object.values(entrees).includes(false), 'les deux cas existent');
});

test('filtre « Cavaliers » : compte, liste et étiquettes avec le signe et le mot', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/`);
  await pret(p);
  const bouton = p.locator('.ex-filtre[data-filtre="c"]');
  assert.match(await bouton.innerText(), /Cavaliers \(12\)/);
  await bouton.click();
  assert.equal(await bouton.getAttribute('aria-pressed'), 'true');
  const visibles = await p.locator('.ex-piece:not([hidden])').evaluateAll((l) => l.map((e) => e.dataset.ref));
  assert.equal(visibles.length, 12);
  assert.ok(visibles.every((r) => /^JP\d+$/.test(r)), 'la liste ne garde que les embases JP');
  assert.match(await p.locator('#ex-compte').innerText(), /^12 pièces : cavaliers\.$/);
  assert.equal(await p.locator('.ex-etiquette.cav').count(), 12);
  assert.match((await p.locator('.ex-etiquette.cav').first().innerText()).replace(/\s+/g, ' '), /^∩ cavalier · JP\d+$/);
  const jp = await p.evaluate(`(() => { let m; ${SCENE}.traverse((o) => { if (!m && o.name === 'JP12') o.traverse((x) => { if (!m && x.isMesh) m = x.material; }); }); return m.emissive.getHexString(); })()`);
  assert.notEqual(jp, '000000', 'JP12 allumée dans la scène');
  // Avec ⚡ en plus, un cavalier d'alimentation prend la marque ⚡ (la plus importante).
  await p.locator('.ex-filtre[data-filtre="a"]').click();
  assert.match(await p.locator('#ex-compte').innerText(), /pièces d'alimentation, cavaliers\.$/);
  const contrasteBouton = await contraste(p, '.ex-filtre[data-filtre="c"]');
  assert.ok(contrasteBouton >= 4.5, `bouton « Cavaliers » actif : contraste ${contrasteBouton.toFixed(2)}`);
});

test('adresse ?ref=R24 : la pièce est choisie à l\'ouverture ; une référence inconnue est ignorée', async (t) => {
  const p = await page(t, { viewport: { width: 1200, height: 850 } });
  await p.goto(`${base}/explorer/msp1/?ref=R24`);
  assert.equal(await p.locator('#ex-panneau .ex-ref-gros').innerText(), 'R24');
  assert.equal(await p.locator('.ex-piece[data-ref="R24"] .ex-ref').getAttribute('aria-pressed'), 'true');
  await pret(p);
  assert.equal((await p.locator('.ex-etiquette.choisie').innerText()).replace(/\s+/g, ' '), 'R24 · 4,7 kΩ · étape 1', 'la carte chargée, la pièce y est montrée');
  await p.waitForTimeout(1500);
  assert.ok(await p.evaluate(() => document.querySelector('model-viewer').getCameraOrbit().radius) < 0.2, 'la caméra vise la pièce');
  for (const ref of ['r24', 'XYZ', 'constructor', '__proto__', '', '%3Cb%3E']) {
    await p.goto(`${base}/explorer/msp1/?ref=${ref}`);
    await p.locator('#ex-compte').waitFor();
    assert.equal(await p.locator('#ex-panneau .ex-ref-gros').count(), ref === 'r24' ? 1 : 0, `?ref=${ref}`);
  }
});

test('sans JavaScript : ni cadre 3D, ni panneau, ni réglages ; la liste dit le sens et mène aux fiches', async (t) => {
  const p = await page(t, { javaScriptEnabled: false });
  await p.goto(`${base}/explorer/msp1/`);
  for (const sel of ['#ex-viewer', '.ex-panneau', '.ex-reglages', '#ex-repli', '.ex-liste-aide']) assert.equal(await p.locator(sel).isVisible(), false, `${sel} masqué`);
  assert.ok(await p.locator('noscript p').isVisible(), 'le message dit que la liste marche sans JavaScript');
  assert.equal(await p.locator('.ex-piece').count(), 86);
  const d5 = p.locator('.ex-piece[data-ref="D5"]');
  assert.ok(await d5.locator('a[href="/piece/msp1/D5/"]').isVisible(), 'lien vers la fiche de D5');
  assert.match(await d5.locator('.ex-sens-ligne').innerText(), /^Sens : bague/);
  assert.equal(await p.locator('.ex-piece[data-ref="R24"] .ex-sens-ligne').count(), 0, 'pas de sens pour une pièce non polarisée');
  assert.ok(!p.requetes.some((u) => /\.glb|model-viewer/.test(u)), 'rien de 3D demandé');
});

test('avec JavaScript, la liste porte aussi le lien « Fiche » et le sens des pièces polarisées', async (t) => {
  const p = await pageSans3d(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/explorer/${id}/`);
    const d = await p.evaluate(() => JSON.parse(document.getElementById('donnees-explorer').textContent));
    const lignes = await p.locator('.ex-piece').evaluateAll((l) => l.map((li) => ({ ref: li.dataset.ref, fiche: li.querySelector('a.ex-fiche')?.getAttribute('href'), sens: !!li.querySelector('.ex-sens-ligne') })));
    for (const l of lignes) {
      assert.equal(l.fiche, d.pieces[l.ref].f, `${id} ${l.ref} : lien vers la fiche`);
      assert.equal(l.sens, !!(d.pieces[l.ref].p && d.pieces[l.ref].s), `${id} ${l.ref} : sens affiché si la pièce est polarisée`);
    }
  }
  assert.ok(await p.locator('#ex-viewer, #ex-repli').first().count(), 'page normale');
});
