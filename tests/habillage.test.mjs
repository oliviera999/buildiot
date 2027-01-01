// Habillage « atelier n³ » : bulles d'Olu, états des pièces, vue sobre, liens vers les fiches, accueil et menu,
// cibles tactiles, angles. Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const BULLES = ['Bien joué !', 'Une de plus de posée.', 'Et hop, la suivante !', 'Beau travail.'];
let serveur, base, navigateur;

before(async () => {
  serveur = createServer(async (req, res) => {
    let f = join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' });
      res.end(await readFile(f));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

async function page(t, opts = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const p = await ctx.newPage();
  const erreurs = [];
  const externes = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) externes.push(r.url()); });
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
    assert.deepEqual(externes, [], 'aucune ressource externe (pas de CDN)');
    await ctx.close();
  });
  return p;
}
async function demarrer(p, profil = 'msp1') {
  await p.goto(`${base}/souder/${profil}/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.lots .lot button.btn.grand').first().waitFor({ state: 'visible', timeout: 5000 });
}
// Après une pose, Souder ignore les appuis pendant 400 ms (garde contre le double appui) : on attend
// la fin de cette garde avant de cliquer, sinon Playwright réessaie avec des pauses de plus en plus longues.
const sansGarde = (p) => p.waitForFunction(() => !document.querySelector('.lots.garde'));
const poserLot = async (p, sel = '.lots .lot:not(.alim) button.btn.grand') => {
  await sansGarde(p);
  await p.locator(sel).first().click();
};
// Pose des lots (hors alimentation) l'un après l'autre jusqu'à ce que la bulle d'Olu apparaisse.
// La bulle est volontairement retenue quand elle recouvrirait un avertissement : selon la mise en page
// (lien « Fiche » présent ou non, taille de l'écran), elle peut venir au 1er ou au 5e lot.
async function poserJusquaBulle(p, max = 12) {
  for (let i = 0; i < max; i++) {
    await poserLot(p);
    if (await p.locator('.olu-bulle').waitFor({ state: 'visible', timeout: 700 }).then(() => true, () => false)) return i + 1;
  }
  throw new Error(`aucune bulle d'Olu après ${max} lots posés`);
}
// Fixe les données du mode Souder servies à la page (indépendant du chantier « fiches » : F remplit `f`
// pour toutes les pièces) : toutes les adresses de fiche sont retirées, puis `fiches` est appliqué.
async function donneesSouder(p, profil, fiches = {}) {
  await p.route(new RegExp(`/souder/${profil}/(\\?.*)?$`), async (route) => {
    const rep = await route.fetch();
    const html = (await rep.text()).replace(/(<script type="application\/json" id="donnees-souder">)([\s\S]*?)(<\/script>)/, (_, a, json, c) => {
      const d = JSON.parse(json);
      for (const piece of Object.values(d.pieces)) delete piece.f;
      for (const [ref, adresse] of Object.entries(fiches)) d.pieces[ref].f = adresse;
      return a + JSON.stringify(d).replace(/</g, '\\u003c') + c;
    });
    await route.fulfill({ response: rep, body: html });
  });
}

test('petite bulle d\'Olu : elle apparaît après un lot posé (phrase fixe), puis disparaît seule après 2 s', async (t) => {
  const p = await page(t);
  await demarrer(p);
  assert.equal(await p.locator('.olu-bulle').count(), 0, 'pas de bulle avant le premier geste');
  // la durée est mesurée dans la page (indépendante de la lenteur de Playwright ou de la machine)
  await p.evaluate(() => {
    window.__bulle = { texte: '', debut: null, fin: null };
    new MutationObserver(() => {
      const b = document.querySelector('.olu-bulle');
      const t = performance.now();
      if (b && window.__bulle.debut === null) { window.__bulle.debut = t; window.__bulle.texte = b.textContent.trim(); window.__bulle.cache = b.getAttribute('aria-hidden'); }
      if (!b && window.__bulle.debut !== null && window.__bulle.fin === null) window.__bulle.fin = t;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await poserJusquaBulle(p);
  await p.waitForFunction(() => window.__bulle.fin !== null, null, { timeout: 6000 });
  const m = await p.evaluate(() => window.__bulle);
  assert.ok(BULLES.includes(m.texte), `une des phrases fixes (reçu : ${m.texte})`);
  assert.equal(m.cache, 'true', 'décorative : le message « posée » est déjà annoncé');
  const duree = m.fin - m.debut;
  assert.ok(duree >= 1800 && duree <= 2600, `disparaît seule après 2 s (mesuré : ${Math.round(duree)} ms)`);
  assert.equal(await p.locator('.olu-bulle').count(), 0);
});

test('la petite bulle ne recouvre jamais « Touche à l\'alimentation », « Sens à respecter » ni un bandeau jaune', async (t) => {
  const p = await page(t);
  await demarrer(p);
  await p.evaluate(() => {
    window.__recouvre = [];
    new MutationObserver(() => {
      const b = document.querySelector('.olu-bulle');
      if (!b) return;
      const rb = b.getBoundingClientRect();
      for (const el of document.querySelectorAll('.lot .pastille, .lot .lot-sens, .bandeau-jaune')) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && r.left < rb.right && r.right > rb.left && r.top < rb.bottom && r.bottom > rb.top) window.__recouvre.push(el.className + ' : ' + el.textContent.trim().slice(0, 40));
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  let bulles = 0;
  for (let i = 0; i < 60; i++) {
    const b = p.locator('.lots .lot button.btn.grand').first();
    if (!(await b.isVisible())) break;
    await sansGarde(p);
    await b.click();
    await p.waitForTimeout(120);
    bulles += await p.locator('.olu-bulle').count();
    if ((await p.locator('.olu-fin').count()) > 0) break;
  }
  assert.ok(bulles > 0, 'la bulle apparaît quand rien n\'est recouvert');
  assert.deepEqual(await p.evaluate(() => window.__recouvre), [], 'aucun avertissement recouvert par la bulle');
});

test('pas de bulle réjouie sur une pièce d\'alimentation', async (t) => {
  const p = await page(t);
  await demarrer(p);
  await p.locator('.lots .lot.alim button.btn.grand').first().click();
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.olu-bulle').count(), 0);
});

test('jamais d\'Olu sur l\'écran des contrôles (verrou) : ni bulle, ni message, vue sobre', async (t) => {
  const p = await page(t);
  await demarrer(p);
  await poserJusquaBulle(p);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  await p.locator('.verrou-panneau').waitFor({ state: 'visible' });
  assert.equal(await p.locator('.olu-bulle').count(), 0, 'la bulle est retirée dès l\'ouverture des contrôles');
  assert.equal(await p.locator('.olu-fin').count(), 0);
  assert.equal(await p.locator('.vue-sobre .olu:visible, .vue-sobre .olu-portrait:visible, .vue-sobre img.olu-montre:visible').count(), 0, 'aucun portrait d\'Olu dans la vue');
  // version sobre : fond blanc, pas de papier ligné, pas de marge rouge, pas d'angle
  const style = await p.evaluate(() => ({
    classe: document.body.classList.contains('sobre'),
    fond: getComputedStyle(document.body).backgroundColor,
    image: getComputedStyle(document.body).backgroundImage,
    marge: getComputedStyle(document.body, '::before').display,
    coche: getComputedStyle(document.querySelector('.case-controle input')).transform,
    verrou: document.querySelector('.verrou-panneau').getBoundingClientRect().top,
  }));
  assert.ok(style.classe);
  assert.equal(style.fond, 'rgb(255, 255, 255)');
  assert.equal(style.image, 'none');
  assert.equal(style.marge, 'none');
  assert.equal(style.coche, 'none', 'cases droites sur cet écran');
  assert.ok(style.verrou < 400, 'le panneau du verrou est tout en haut');
  // retour sur une étape : le décor revient
  await p.locator('.puce', { hasText: /^1$/ }).first().click();
  assert.equal(await p.evaluate(() => document.body.classList.contains('sobre')), false);
});

test('pas de bulle quand une alerte (point à vérifier / à trancher) est affichée pour l\'étape', async (t) => {
  const p = await page(t);
  await demarrer(p, 'n3pp');
  // cherche une étape qui affiche un bandeau jaune, hors alimentation
  let trouve = false;
  for (let n = 1; n <= 8 && !trouve; n++) {
    await p.locator('.etapes-puces .puce', { hasText: new RegExp(`^${n}\\s*(✓)?$`) }).first().click();
    if (await p.locator('.bandeau-jaune:visible').count()) {
      const lot = p.locator('.lots .lot:not(.alim) button.btn.grand');
      if (await lot.count()) { await lot.first().click(); trouve = true; }
    }
  }
  assert.ok(trouve, 'n3pp a au moins une étape avec alerte et un lot hors alimentation');
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.olu-bulle').count(), 0, 'aucune bulle sous une alerte');
});

test('étape finie : Olu montre du doigt « Étape finie. Prochaine : N. », puis disparaît au geste suivant', async (t) => {
  const p = await page(t);
  await demarrer(p);
  for (let i = 0; i < 80; i++) {
    if (await p.locator('.olu-fin').count()) break;
    const b = p.locator('.lots .lot button.btn.grand').first();
    if (!(await b.isVisible())) break;
    await sansGarde(p);
    await b.click();
  }
  const fin = p.locator('.olu-fin');
  await fin.waitFor({ state: 'visible', timeout: 2000 });
  assert.match((await fin.innerText()).replace(/\s+/g, ' '), /Étape finie\. Prochaine : 2\./);
  assert.match(await fin.locator('img').getAttribute('src'), /\/img\/olu\/montre\.png$/);
  assert.equal(await fin.locator('img').evaluate((i) => i.naturalWidth > 0), true, 'la pose « montre » se charge');
  await poserLot(p, '.lots .lot button.btn.grand');
  assert.equal(await p.locator('.olu-fin').count(), 0, 'le message part au geste suivant');
});

test('pièces en étiquettes : pastilles, posée (coche, fond pâle, bordure), pas encore reçue (barré gris)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  // une pièce « pas encore reçue » au départ : barré gris conservé
  const bascule = p.locator('.depart-etape').first().locator('.ref-bascule').last();
  await bascule.click();
  const manque = await bascule.evaluate((e) => ({ classe: e.className, deco: getComputedStyle(e).textDecorationLine, fond: getComputedStyle(e).backgroundColor, police: getComputedStyle(e).fontFamily + ' ' + getComputedStyle(e).fontWeight }));
  assert.match(manque.classe, /manque/);
  assert.equal(manque.deco, 'line-through');
  assert.equal(manque.fond, 'rgb(107, 107, 107)');
  assert.match(manque.police, /Raleway.* 800/, 'référence en Raleway 800');
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.lots .lot').first().waitFor({ state: 'visible' });
  // pastilles
  const polarise = p.locator('.lot.polarise').first();
  assert.ok(await polarise.locator('.pastille.sens').isVisible(), 'pastille « sens à respecter »');
  assert.match(await polarise.locator('.pastille.sens').innerText(), /Sens à respecter/);
  const alim = p.locator('.lot.alim').first();
  const pa = alim.locator('.pastille.lot-alim');
  assert.match((await pa.innerText()).toLowerCase(), /alimentation/);
  assert.ok(await pa.locator('.eclair').count(), 'éclair');
  // pose d'une pièce seule dans un lot de plusieurs : une étiquette « posée » apparaît dans le lot
  const groupe = p.locator('.lot:not(.unitaire)').first();
  await groupe.locator('button.lien').first().click();
  await groupe.locator('.lot-detail button.lien').first().click();
  const posee = p.locator('.lot .etiquette-posee').first();
  await posee.waitFor({ state: 'visible' });
  const st = await posee.evaluate((e) => ({ coche: !!e.querySelector('.coche-v'), bordure: getComputedStyle(e).borderTopWidth, fond: getComputedStyle(e).backgroundColor, texte: e.textContent }));
  assert.ok(st.coche, 'coche verte');
  assert.equal(st.bordure, '2px', 'bordure pleine');
  assert.notEqual(st.fond, 'rgba(0, 0, 0, 0)');
  assert.match(st.texte, /posée/, 'dit aussi « posée » (pas que la couleur)');
  // le bouton de pose fait au moins 56 px
  assert.ok((await p.locator('.lots .lot button.btn.grand').first().boundingBox()).height >= 56);
});

test('accroche fiches : lien « Fiche » si d.pieces[ref].f existe, rien sinon', async (t) => {
  const p = await page(t);
  await donneesSouder(p, 'msp1', { D5: '/piece/msp1/D5/' });
  await demarrer(p);
  const lienD5 = p.locator('.lot', { hasText: 'D5' }).locator('a.lien-fiche');
  assert.equal(await lienD5.count(), 1);
  assert.equal(await lienD5.getAttribute('href'), '/piece/msp1/D5/');
  assert.ok((await lienD5.boundingBox()).height >= 44, 'cible tactile ≥ 44 px');
  assert.equal(await p.locator('a.lien-fiche').count(), 1, 'aucune adresse inventée pour les autres pièces');
});

test('sans adresse de fiche : aucun lien « Fiche »', async (t) => {
  const p = await page(t);
  await donneesSouder(p, 'msp1'); // aucune pièce n'a de `f`
  await demarrer(p);
  assert.equal(await p.locator('a.lien-fiche').count(), 0);
});

test('avec des fiches pour toutes les pièces (chantier F) : un lien « Fiche » par pièce, bien rangé', async (t) => {
  const p = await page(t);
  const pieces = await (async () => {
    const html = await readFile(join(SITE, 'souder', 'msp1', 'index.html'), 'utf8');
    return Object.keys(JSON.parse(html.match(/id="donnees-souder">([\s\S]*?)<\/script>/)[1]).pieces);
  })();
  await donneesSouder(p, 'msp1', Object.fromEntries(pieces.map((r) => [r, `/piece/msp1/${r}/`])));
  await demarrer(p);
  const liens = await p.locator('.lots a.lien-fiche').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  assert.ok(liens.length >= 1 && liens.every((h) => /^\/piece\/msp1\/[A-Z]+\d+\/$/.test(h)));
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, true, 'pas de débordement horizontal');
});

test('synchronisation : un état déjà démarré reçu (avancement:maj) fait quitter l\'écran de départ pour Souder', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).waitFor({ state: 'visible' });
  assert.equal(await p.locator('.depart-etape').first().isVisible(), true, 'on est sur l\'écran de départ');
  await p.evaluate(() => {
    window.dispatchEvent(new CustomEvent('avancement:maj', { detail: { v: 1, profil: 'msp1', carte: '7', depart: true, entree: null, posees: [], pasRecues: [], controles: {}, maj: '2999-01-01T00:00:00.000Z' } }));
  });
  await p.locator('.lots .lot button.btn.grand').first().waitFor({ state: 'visible', timeout: 3000 });
  assert.equal(await p.locator('.depart-etape').first().isVisible(), false, 'l\'écran de départ est quitté');
  assert.match(await p.locator('.barre-prog').innerText(), /^0\//);
  // un état plus ancien, ou d'une autre carte, ne change rien
  await p.getByRole('button', { name: 'Départ (entrée, pièces pas reçues)' }).click();
  await p.locator('.depart-etape').first().waitFor({ state: 'visible' });
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('avancement:maj', { detail: { v: 1, profil: 'msp1', carte: '8', depart: true, posees: [], pasRecues: [], controles: {}, maj: '2999-01-01T00:00:00.000Z' } })));
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.depart-etape').first().isVisible(), true, 'autre carte : ignoré');
});

test('cibles tactiles : ≥ 44 px (≥ 56 px pour la pose) sur l\'accueil, le mode Souder et les blocs « Alternatives »', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/`);
  for (const sel of ['.entete nav a', '.onglet-souder', '.onglets a.onglet', '.tuile']) {
    for (const e of await p.locator(sel).all()) if (await e.isVisible()) assert.ok((await e.boundingBox()).height >= 44, `${sel} ≥ 44 px`);
  }
  await demarrer(p);
  for (const sel of ['.puce', '.verrou', '.barre-prog', '.lot .lien']) {
    for (const e of await p.locator(sel).all()) if (await e.isVisible()) assert.ok((await e.boundingBox()).height >= 44, `${sel} ≥ 44 px`);
  }
  for (const e of await p.locator('.lots .lot button.btn.grand').all()) assert.ok((await e.boundingBox()).height >= 56, 'bouton de pose ≥ 56 px');
  // « Alternatives » (bloc dépliable commun) : même règle sur Souder, une fiche et Composants
  const alternatives = async (ou) => {
    const l = await p.locator('details.alt > summary').evaluateAll((x) => x.filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect().height));
    assert.ok(l.length >= 1, `${ou} : au moins un bloc « Alternatives » visible`);
    assert.ok(Math.min(...l) >= 44, `${ou} : « Alternatives » ≥ 44 px (plus petit : ${Math.min(...l)} px)`);
  };
  await alternatives('Souder');
  await p.goto(`${base}/piece/msp1/R24/`);
  await alternatives('fiche');
  await p.goto(`${base}/composants/`);
  await p.locator('details.alt > summary').first().waitFor({ state: 'visible' });
  await alternatives('Composants');
});

test('photos scotchées : angle de ±1°, droit pour les étapes 1, 4, 6, 7, à plat au survol et sous « réduire les animations »', async (t) => {
  const p = await page(t, { viewport: { width: 1280, height: 800 } });
  await p.goto(`${base}/guide/msp1/`);
  const angle = (sel) => p.locator(sel).first().evaluate((e) => getComputedStyle(e).transform);
  assert.notEqual(await angle('a.image-etape[href*="/etape-3-"]'), 'none', 'étape 3 : inclinée');
  for (const n of [1, 4, 6, 7]) assert.equal(await angle(`a.image-etape[href*="/etape-${n}-"]`), 'none', `étape ${n} : annotations de polarité, image droite`);
  const photo = p.locator('a.image-etape[href*="/etape-3-"]').first();
  assert.ok(await photo.evaluate((e) => e.classList.contains('photo')), 'classe .photo');
  const alt = await photo.locator('img').getAttribute('alt');
  assert.equal((await photo.locator('.photo-legende').innerText()).trim(), alt, 'la légende est le texte alternatif');
  await photo.scrollIntoViewIfNeeded();
  await photo.hover();
  await p.waitForTimeout(400);
  assert.equal(await angle('a.image-etape[href*="/etape-3-"]'), 'none', 'à plat au survol');
  // réduire les animations
  const ctx2 = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const q = await ctx2.newPage();
  await q.goto(`${base}/guide/msp1/`);
  assert.equal(await q.locator('a.image-etape[href*="/etape-3-"]').first().evaluate((e) => getComputedStyle(e).transform), 'none');
  await ctx2.close();
});

test('papier ligné : lignes tous les 32 px, marge rouge fine sur téléphone, cartes restent blanches', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/msp1/`);
  const s = await p.evaluate(() => ({
    fond: getComputedStyle(document.body).backgroundColor,
    image: getComputedStyle(document.body).backgroundImage,
    marge: getComputedStyle(document.body, '::before').borderLeftWidth,
    margeCouleur: getComputedStyle(document.body, '::before').borderLeftColor,
    gauche: getComputedStyle(document.body, '::before').left,
    carte: getComputedStyle(document.querySelector('.section-guide')).backgroundColor,
    debordement: document.documentElement.scrollWidth - innerWidth,
  }));
  assert.equal(s.fond, 'rgb(246, 241, 231)');
  assert.match(s.image, /repeating-linear-gradient/);
  assert.match(s.image, /rgb\(227, 220, 205\)/);
  assert.equal(s.marge, '1px', 'marge fine sur téléphone');
  assert.equal(s.margeCouleur, 'rgb(229, 163, 163)');
  assert.ok(parseFloat(s.gauche) <= 8, 'la marge ne rogne pas le texte');
  assert.equal(s.carte, 'rgb(255, 255, 255)');
  assert.ok(s.debordement <= 0, 'pas de défilement horizontal de la page');
});

test('contrôles (vue sobre) : la bande de gauche dit l\'état : fait = verte, bloqué = pointillée', async (t) => {
  const p = await page(t);
  await demarrer(p);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  const bloque = await p.locator('.controle.bloque').first().evaluate((e) => ({ l: getComputedStyle(e).borderLeftWidth, s: getComputedStyle(e).borderLeftStyle }));
  assert.deepEqual(bloque, { l: '8px', s: 'dashed' });
  const c = p.locator('.controle:not(.bloque)').first();
  for (const k of await c.locator('input[type=checkbox]').all()) await k.check();
  const fait = await c.evaluate((e) => ({ cl: e.className, l: getComputedStyle(e).borderLeftWidth, c: getComputedStyle(e).borderLeftColor }));
  assert.match(fait.cl, /fait/);
  assert.equal(fait.l, '8px');
  assert.equal(fait.c, 'rgb(27, 110, 69)');
});

test('cases à cocher des contrôles : vraie case, 28 px, coche blanche sur la couleur du guide', async (t) => {
  const p = await page(t);
  await demarrer(p);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  const c = p.locator('.controle:not(.bloque) .case-controle input[type=checkbox]').first();
  await c.check();
  const s = await c.evaluate((e) => { const r = e.getBoundingClientRect(); return { l: r.width, h: r.height, fond: getComputedStyle(e).backgroundColor, apparence: getComputedStyle(e).appearance, coche: getComputedStyle(e, '::after').borderLeftColor }; });
  assert.ok(Math.abs(s.l - 28) < 2 && Math.abs(s.h - 28) < 2);
  assert.equal(s.apparence, 'none');
  assert.equal(s.fond, 'rgb(31, 99, 145)', 'couleur (foncée) du guide msp1');
  assert.equal(s.coche, 'rgb(255, 255, 255)');
  assert.ok(await c.isChecked());
});

test('tableaux : traits fins, entête sur fond papier, lignes alternées, défilement sur téléphone', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/msp1/`);
  const s = await p.evaluate(() => {
    const th = document.querySelector('.tableau th');
    const tr2 = document.querySelectorAll('.tableau tbody tr')[1].querySelector('td');
    const w = document.querySelector('.tableau');
    return { th: getComputedStyle(th).backgroundColor, trait: getComputedStyle(th).borderLeftColor, alterne: getComputedStyle(tr2).backgroundColor, ov: getComputedStyle(w).overflowX, tab: w.getAttribute('tabindex'), debord: document.documentElement.scrollWidth - innerWidth };
  });
  assert.equal(s.th, 'rgb(246, 241, 231)');
  assert.equal(s.trait, 'rgb(221, 213, 196)');
  assert.equal(s.alterne, 'rgb(252, 250, 245)');
  assert.equal(s.ov, 'auto');
  assert.equal(s.tab, '0', 'le tableau défilant se parcourt au clavier');
  assert.ok(s.debord <= 0);
});

test('sommaire de carnet : numéros en Raleway, texte du lien identique à celui du HTML construit', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/msp1/`);
  const s = await p.evaluate(() => {
    const a = [...document.querySelectorAll('.sommaire a')].find((x) => /Étape 4/.test(x.textContent));
    return { num: a.querySelector('.som-num').textContent, police: getComputedStyle(a.querySelector('.som-num')).fontFamily, texte: a.textContent.replace(/\s+/g, ' ').trim() };
  });
  assert.equal(s.num, 'Étape 4');
  assert.match(s.police, /Raleway/);
  assert.equal(s.texte, 'Étape 4 : transistor Q8 et points de test', 'texte lu inchangé (la majuscule n\'est que visuelle)');
  assert.equal(await p.evaluate(() => getComputedStyle([...document.querySelectorAll('.som-txt')].find((x) => /^transistor/.test(x.textContent)), '::first-letter').textTransform), 'uppercase');
});

test('accueil : couverture de carnet, titre exact, Olu montre du doigt, onglets Souder, Imprimer et Explorer', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/`);
  assert.equal((await p.locator('h1').innerText()).trim(), 'Guides de soudure de la carte n3-universal');
  assert.ok((await p.content()).includes('<h1 id="titre-accueil">Guides de soudure de la carte n3-universal</h1>'), 'titre conservé tel quel');
  assert.equal(await p.locator('.couverture .olu-montre').getAttribute('src'), '/img/olu/montre.png');
  assert.ok((await p.locator('.couverture-logo').boundingBox()).width >= 80, 'logo agrandi');
  // la liste exacte des onglets, chacun avec son lien
  assert.deepEqual(
    await p.locator('.onglets > *').evaluateAll((l) => l.map((e) => [e.querySelector('b').textContent.trim(), e.getAttribute('href')])),
    [['Souder', '/souder/'], ['Imprimer', '/imprimer/'], ['Explorer', '/explorer/']],
  );
  // le menu de l'en-tête, dans l'ordre
  assert.deepEqual(
    await p.locator('.entete nav a').evaluateAll((l) => l.map((a) => [a.textContent.trim(), a.getAttribute('href')])),
    [['Souder', '/souder/'], ['Imprimer', '/imprimer/'], ['Composants', '/composants/'], ['Explorer', '/explorer/'], ['Glossaire', '/glossaire/']],
  );
  assert.equal((await p.request.get(`${base}/explorer/`)).status(), 200, 'la page /explorer/ existe');
  assert.equal(await p.locator('.tuile[data-guide]').count(), 5, 'cinq tuiles de guides');
  for (const e of await p.locator('.tuile').all()) assert.notEqual(await e.evaluate((x) => getComputedStyle(x).borderLeftWidth), '0px', 'bande de couleur');
});

test('lien d\'évitement : caché, premier Tab = « Aller au contenu », Entrée amène le focus dans le contenu', async (t) => {
  const p = await page(t);
  for (const url of ['/', '/guide/msp1/', '/souder/msp1/?carte=7', '/piece/msp1/R24/', '/composants/']) {
    await p.goto(`${base}${url}`);
    const lien = p.locator('body > a.evitement');
    assert.equal(await p.evaluate(() => document.body.firstElementChild.matches('a.evitement[href="#contenu"]')), true, `${url} : premier élément de la page`);
    const cache = await lien.boundingBox();
    assert.ok(cache.y + cache.height <= 0, `${url} : hors de l'écran tant qu'il n'a pas le focus`);
    assert.ok(cache.x + cache.width <= 390, `${url} : il n'élargit pas la page`);
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Aller au contenu', `${url} : premier arrêt de tabulation`);
    const b = await lien.boundingBox();
    assert.ok(b.y >= 0 && b.x >= 0 && b.height >= 44, `${url} : visible au focus, cible ≥ 44 px`);
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'contenu', `${url} : le focus passe dans <main>`);
    assert.equal(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', `${url} : pas de cadre autour de toute la page`);
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => !!document.activeElement.closest('main') && document.activeElement.id !== 'contenu'), true, `${url} : Tab suivant = premier élément du contenu, pas le menu`);
  }
});

// État du chevron de chaque <summary> visible : texte de ::before, et marqueur natif encore affiché ou non.
const chevrons = (p, sel = 'details > summary') => p.locator(sel).evaluateAll((l) => l.filter((s) => s.getClientRects().length).map((s) => {
  const st = getComputedStyle(s);
  return {
    texte: s.textContent.trim().slice(0, 30),
    ouvert: s.parentElement.open,
    chevron: getComputedStyle(s, '::before').content.replace(/^"(.)".*$/, '$1'),
    natif: st.display === 'list-item' && st.listStyleType !== 'none',
  };
}));

test('blocs dépliables : un chevron ▸ (fermé) ou ▾ (ouvert) sur chaque <summary>, sans triangle en double', async (t) => {
  const p = await page(t);
  const verifier = async (ou, min) => {
    const l = await chevrons(p);
    assert.ok(l.length >= min, `${ou} : au moins ${min} bloc(s) dépliable(s) visible(s) (trouvé : ${l.length})`);
    for (const c of l) {
      assert.equal(c.chevron, c.ouvert ? '▾' : '▸', `${ou} : « ${c.texte} » montre qu'il s'ouvre`);
      assert.equal(c.natif, false, `${ou} : « ${c.texte} » n'a pas en plus le triangle du navigateur`);
    }
  };
  await p.goto(`${base}/piece/msp1/R24/`);
  await verifier('fiche', 2); // « Alternatives » et « Pour aller plus loin »
  await p.locator('.fiche-plus-loin > summary').click();
  assert.equal(await p.locator('.fiche-plus-loin').evaluate((d) => d.open), true);
  await verifier('fiche, bloc ouvert', 2);
  await demarrer(p);
  await verifier('Souder', 2); // consignes de l'étape, six gestes, alternatives
  await p.goto(`${base}/glossaire/`);
  await verifier('glossaire', 1);
  await p.goto(`${base}/composants/`);
  await p.locator('details.alt > summary').first().waitFor({ state: 'visible' });
  await verifier('Composants', 1);
});

test('impression : les blocs repliés s\'ouvrent pour le papier, puis se referment (ceux qui étaient ouverts le restent)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/piece/msp1/R24/`);
  const etat = () => p.locator('details').evaluateAll((l) => l.map((d) => d.open));
  assert.deepEqual(await etat(), [false, false], 'fiche : « Alternatives » et « Pour aller plus loin » repliés au départ');
  await p.locator('details.alt > summary').click(); // l'élève en ouvre un
  assert.deepEqual(await etat(), [true, false]);
  await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await p.emulateMedia({ media: 'print' });
  assert.deepEqual(await etat(), [true, true], 'tout est ouvert pour l\'impression');
  const hauteur = await p.locator('.fiche-plus-loin').evaluate((d) => [...d.children].filter((e) => e.tagName !== 'SUMMARY').reduce((h, e) => h + e.getBoundingClientRect().height, 0));
  assert.ok(hauteur > 40, `le contenu de « Pour aller plus loin » s'imprime (hauteur : ${Math.round(hauteur)} px)`);
  await p.emulateMedia({ media: 'screen' });
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.deepEqual(await etat(), [true, false], 'après l\'impression : chacun retrouve son état');
  // deux « beforeprint » de suite (certains navigateurs) : rien n'est oublié
  await p.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')); });
  assert.deepEqual(await etat(), [true, false]);
});

test('impression : ni lien d\'évitement, ni bouton d\'action, ni lien en pastille sur le papier (tous les modes)', async (t) => {
  const p = await page(t);
  const visibles = (sel) => p.locator(sel).evaluateAll((l) => l.filter((e) => e.getClientRects().length).length);
  for (const [url, sel, min] of [['/piece/msp1/R24/', '.btn', 1], ['/composants/', '.btn', 1], ['/imprimer/', '.actions-tuile, .lien-pastille', 2], ['/explorer/msp1/', '.evitement', 1]]) {
    await p.emulateMedia({ media: 'screen' });
    await p.goto(`${base}${url}`);
    await p.locator(sel).first().waitFor({ state: 'attached' });
    assert.ok(await visibles(sel) >= min, `${url} : « ${sel} » présent à l'écran`);
    await p.emulateMedia({ media: 'print' });
    assert.equal(await visibles('.evitement, .btn, .actions-tuile, .lien-pastille'), 0, `${url} : rien de tout cela à l'impression`);
    assert.equal(await visibles('.entete, .pied'), 0, `${url} : ni en-tête ni pied`);
  }
  // mode Souder en cours : les boutons de pose disparaissent, le texte de l'étape reste
  await p.emulateMedia({ media: 'screen' });
  await demarrer(p);
  await p.emulateMedia({ media: 'print' });
  assert.equal(await visibles('.btn'), 0, 'Souder : aucun bouton d\'action à l\'impression');
  assert.ok(await visibles('.lots .lot') >= 1, 'Souder : les pièces de l\'étape restent imprimées');
});

// Contraste WCAG entre deux couleurs « rgb(r, g, b) » ou « #rrggbb ».
const contraste = (a, b) => {
  const lum = (c) => {
    const v = c.startsWith('#') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number);
    const [r, g, bl] = v.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [clair, sombre] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
};

test('bordures : --trait-fort fait au moins 3 pour 1 sur la carte et sur le papier ; les onglets de l\'accueil l\'utilisent', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/`);
  const v = await p.evaluate(() => {
    const st = getComputedStyle(document.documentElement);
    const lire = (n) => st.getPropertyValue(n).trim();
    const onglet = getComputedStyle(document.querySelector('.onglets a.onglet:not(.onglet-souder)'));
    return { fort: lire('--trait-fort'), carte: lire('--carte'), papier: lire('--papier'), papier2: lire('--papier-2'), bord: onglet.borderLeftColor, fond: onglet.backgroundColor, page: getComputedStyle(document.body).backgroundColor };
  });
  for (const fond of ['carte', 'papier', 'papier2']) assert.ok(contraste(v.fort, v[fond]) >= 3, `--trait-fort sur --${fond} : ${contraste(v.fort, v[fond]).toFixed(2)}`);
  assert.ok(contraste(v.bord, v.fond) >= 3, `bord d'un onglet sur son fond : ${contraste(v.bord, v.fond).toFixed(2)}`);
  assert.ok(contraste(v.bord, v.page) >= 3, `bord d'un onglet sur le papier : ${contraste(v.bord, v.page).toFixed(2)}`);
});

test('couleurs partagées (polarisée, alimentation, précis, tolérant) : les variables de site.css sont celles du mode Souder', async (t) => {
  const p = await page(t);
  await demarrer(p);
  const v = await p.evaluate(() => {
    // valeur d'une variable, rendue par le navigateur (« rgb(…) »)
    const sonde = document.body.appendChild(document.createElement('span'));
    const lire = (n) => { sonde.style.color = `var(${n})`; return getComputedStyle(sonde).color; };
    const noms = ['--pol', '--pol-trait', '--pol-fond', '--alim', '--alim-fond', '--precis', '--precis-fond', '--tolerant', '--tolerant-fond'];
    const variables = Object.fromEntries(noms.map((n) => [n, lire(n)]));
    sonde.remove();
    const st = (sel) => { const s = getComputedStyle(document.querySelector(sel)); return { texte: s.color, fond: s.backgroundColor, trait: s.borderLeftColor }; };
    return { variables, sens: st('.pastille.sens'), alim: st('.pastille.lot-alim'), lotPol: st('.lot.polarise:not(.alim)').trait, lotAlim: st('.lot.alim').trait };
  });
  assert.deepEqual(v.variables, {
    '--pol': 'rgb(122, 63, 0)', '--pol-trait': 'rgb(230, 126, 34)', '--pol-fond': 'rgb(255, 241, 224)',
    '--alim': 'rgb(183, 28, 28)', '--alim-fond': 'rgb(253, 236, 234)',
    '--precis': 'rgb(155, 28, 28)', '--precis-fond': 'rgb(253, 226, 225)',
    '--tolerant': 'rgb(29, 92, 43)', '--tolerant-fond': 'rgb(217, 240, 217)',
  });
  assert.deepEqual(v.sens, { texte: v.variables['--pol'], fond: v.variables['--pol-fond'], trait: v.variables['--pol-trait'] }, 'pastille « Sens à respecter »');
  assert.deepEqual(v.alim, { texte: v.variables['--alim'], fond: v.variables['--alim-fond'], trait: v.variables['--alim'] }, 'pastille « Touche à l\'alimentation »');
  assert.equal(v.lotPol, v.variables['--pol-trait'], 'bande d\'un lot polarisé');
  assert.equal(v.lotAlim, v.variables['--alim'], 'bande d\'un lot d\'alimentation');
  // précis / tolérant : les étiquettes de site.css passent par les variables, sans changer de couleur
  await p.goto(`${base}/composants/`);
  await p.locator('.etiquette.tol-precis').first().waitFor({ state: 'visible' });
  const e = await p.evaluate(() => Object.fromEntries(['.etiquette.tol-precis', '.etiquette.tol-tolerant'].map((sel) => { const x = document.querySelector(sel); const s = x && getComputedStyle(x); return [sel, s && [s.color, s.backgroundColor]]; })));
  assert.deepEqual(e, { '.etiquette.tol-precis': ['rgb(155, 28, 28)', 'rgb(253, 226, 225)'], '.etiquette.tol-tolerant': ['rgb(29, 92, 43)', 'rgb(217, 240, 217)'] });
});
