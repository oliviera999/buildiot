// Non-régression du mode Souder dans un vrai navigateur (Playwright + node:test).
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.json': 'application/json' };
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
const barre = (p) => p.locator('.barre-prog').innerText();
// Pose tout ce qui reste ; s'arrête quand plus aucun bouton de pose n'apparaît en 2 s.
const poserTout = async (p, max = 300) => {
  for (let i = 0; i < max; i++) {
    const b = p.locator('.lots .lot button.btn.grand').first();
    const visible = await b.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
    if (!visible) return;
    await b.click();
  }
};

for (const profil of PROFILS) {
  test(`${profil} : carte 7, une étape avec une pièce pas reçue, rechargement`, async (t) => {
    const p = await page(t);
    await p.goto(`${base}/souder/${profil}/?carte=7`);
    // première pièce de l'étape 1 hors alimentation → « pas encore reçue »
    const bascule = p.locator('.depart-etape').first().locator('.ref-bascule').last();
    const ref = (await bascule.innerText()).trim();
    await bascule.click();
    await p.locator('.option input').first().check().catch(() => {});
    await p.getByRole('button', { name: "C'est parti" }).click();
    await p.locator('.barre-prog').waitFor();
    const avant = await barre(p);
    assert.match(avant, /^0\//);
    // poser toute l'étape 1 : attendre chaque bouton (machines de CI lentes), s'arrêter
    // quand l'étape affichée n'est plus la 1 ou qu'aucun bouton n'apparaît en 5 s
    const etapeVisible = () => p.locator('.etape-tete:visible .etape-num').first().innerText();
    for (let i = 0; i < 80; i++) {
      if ((await etapeVisible()) !== '1') break;
      const b = p.locator('.lots .lot button.btn.grand').first();
      const visible = await b.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
      if (!visible) break;
      await b.click();
    }
    const apres = await barre(p);
    assert.notEqual(apres, avant);
    await p.reload();
    // attendre qu'Alpine ait rendu la barre (jusqu'à 5 s) avant de comparer
    await p.waitForFunction((v) => document.querySelector('.barre-prog')?.innerText === v, apres, { timeout: 5000 }).catch(() => {});
    assert.equal(await barre(p), apres, 'état conservé après rechargement');
    await p.getByRole('button', { name: /À reprendre/ }).click();
    assert.ok(await p.locator('.reprendre li', { hasText: ref }).count(), `${ref} attend dans « À reprendre »`);
  });
}

test('msp1 : le verrou s’ouvre avec les pièces d’alimentation et C1 à C7, se referme sinon', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await poserTout(p);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  assert.ok(!(await p.locator('.verrou').first().evaluate((e) => e.classList.contains('ouvert'))));
  const cases = p.locator('.controle:not(.bloque) .case-controle input:not([disabled])');
  for (let i = 0; i < 200; i++) {
    const libre = p.locator('.case-controle input:not([disabled]):not(:checked)').first();
    if (!(await libre.count()) || (await p.locator('.verrou.ouvert').count())) break;
    await libre.check();
  }
  assert.ok(await p.locator('.verrou.ouvert').count(), 'verrou ouvert');
  await cases.first().uncheck();
  assert.equal(await p.locator('.verrou.ouvert').count(), 0, 'verrou refermé');
});
