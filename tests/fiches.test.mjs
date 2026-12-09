// Fiches pièces (chantier F) dans un vrai navigateur (Playwright + node:test).
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.json': 'application/json' };
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];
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

async function page(t) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
    await ctx.close();
  });
  return p;
}

/** Un lien interne mène-t-il à une page (et à son ancre) du site construit ? */
async function lienValide(p, href) {
  const [chemin, ancre] = href.split('#');
  let f = join(SITE, chemin || '/');
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) return false;
  if (!ancre || !f.endsWith('.html')) return true;
  const html = await readFile(f, 'utf8');
  return html.includes(`id="${ancre}"`);
}

test('msp1 D5 : la fiche s’affiche, « Pour aller plus loin » se déplie, l’avertissement est là', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/piece/msp1/D5/`);
  await assert.doesNotReject(p.locator('h1', { hasText: 'D5' }).waitFor());
  assert.match(await p.locator('.fiche-tete').innerText(), /1N5822/);
  assert.match(await p.locator('.fiche-etiquettes').innerText(), /polarisée/);
  assert.match(await p.locator('.fiche-etiquettes').innerText(), /alimentation/);
  assert.ok((await p.locator('.fiche-generique').innerText()).length > 80, 'texte générique');
  // Avertissement du guide commun repris sur une pièce d'alimentation.
  assert.match(await p.locator('.fiche-avertissement').innerText(), /la mise sous tension est interdite/);
  // « Pour aller plus loin » : replié au départ, déplié au clic.
  const details = p.locator('details.fiche-plus-loin');
  const corps = details.locator('.fiche-plus-loin-corps');
  assert.equal(await details.evaluate((d) => d.open), false, 'replié au départ');
  assert.equal(await corps.isVisible(), false);
  await details.locator('summary').click();
  assert.equal(await details.evaluate((d) => d.open), true, 'déplié');
  assert.ok(await corps.isVisible());
  assert.match(await corps.innerText(), /VIN_5V/);
  // Retour vers le mode Souder et lien vers l'étape du guide.
  assert.equal(await p.locator('.fiche-retour a').getAttribute('href'), '/souder/msp1/');
  assert.match(await p.locator('.fiche-pastille a').first().getAttribute('href'), /^\/guide\/msp1\/#etape-1$/);
});

for (const profil of PROFILS) {
  test(`${profil} : index des fiches, liens internes valides`, async (t) => {
    const p = await page(t);
    await p.goto(`${base}/piece/${profil}/`);
    const liens = await p.locator('.fiches-liste a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    assert.ok(liens.length > 50, `au moins 50 fiches (${liens.length})`);
    for (const h of liens) assert.ok(await lienValide(p, h), `lien ${h}`);
    // Une fiche au hasard : tous ses liens internes mènent quelque part.
    await p.goto(`${base}${liens[Math.floor(liens.length / 2)]}`);
    const hrefs = await p.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    assert.ok(hrefs.length >= 3);
    for (const h of hrefs) assert.ok(await lienValide(p, h), `lien ${h}`);
  });
}

test('mode Souder : les données portent l’adresse de chaque fiche', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  const d = JSON.parse(await p.locator('#donnees-souder').textContent());
  const refs = Object.keys(d.pieces);
  assert.ok(refs.length > 0);
  for (const r of refs) assert.equal(d.pieces[r].f, `/piece/msp1/${r}/`, `${r}.f`);
  // A1 n'a plus de rôle « repris des données » : sa phrase vient de sa fiche.
  assert.notEqual(d.pieces.A1.r, 'Module ESP32-WROOM-32 DevKitC 38 broches, sur 2 supports 1x19');
});
