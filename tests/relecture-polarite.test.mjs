// Chantier P — ordre des contrôles C8 / C9 et correction D9, vus dans le site construit.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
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

for (const profil of PROFILS) {
  test(`${profil} : Souder affiche C1 à C9, C8 et C9 verrouillés et rappellent l'ordre`, async (t) => {
    const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
    t.after(() => ctx.close());
    const p = await ctx.newPage();
    const erreurs = [];
    p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto(`${base}/souder/${profil}/?carte=11`);
    await p.getByRole('button', { name: "C'est parti" }).click();
    await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
    // attendre le rendu d'Alpine (CI plus lente) avant de lire la liste
    await p.locator('article.controle').nth(8).waitFor({ state: 'visible', timeout: 5000 });
    const ids = await p.locator('article.controle h3 span:first-child').allInnerTexts();
    assert.deepEqual(ids, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9']);
    const c8 = p.locator('article.controle').nth(7);
    const c9 = p.locator('article.controle').nth(8);
    assert.match(await c8.innerText(), /Seulement quand C1 à C7 sont tous cochés, sous la surveillance d'un adulte/);
    assert.match(await c9.innerText(), /toujours sous la surveillance d'un adulte/);
    // Verrou fermé (rien n'est posé) : C8 et C9 restent grisés.
    assert.ok(await c8.evaluate((e) => e.classList.contains('bloque')));
    assert.ok(await c9.evaluate((e) => e.classList.contains('bloque')));
    assert.ok(!(await p.locator('article.controle').nth(6).evaluate((e) => e.classList.contains('bloque'))), 'C7 reste accessible');
    // La règle d'ordre figure dans « Règles à connaître ».
    assert.match(await p.locator('.carnet.regles').innerText(), /Dans quel ordre\. C1 à C7 se font carte débranchée/);
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
  });
}

test('guides publiés : ordre des contrôles et note D9, sans marque de relecture', async () => {
  const commun = await readFile(join(SITE, 'guide', 'commun', 'index.html'), 'utf8');
  assert.match(commun, /Dans quel ordre/);
  assert.match(commun, /D9, posée debout, n'a pas de lettre K sur la carte/);
  const g12 = await readFile(join(SITE, 'guide', 'ffp5cs-12v', 'index.html'), 'utf8');
  assert.match(g12, /la lettre A \(trou de l'anode\)\s: D9 n'a pas de lettre K/);
  for (const g of ['commun', ...PROFILS]) {
    const html = await readFile(join(SITE, 'guide', g, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /\[RELIRE/, `${g} : marque de relecture visible`);
    assert.match(html, /C8 et C9 carte branchée/, `${g} : ordre C8 / C9 précisé`);
  }
});
