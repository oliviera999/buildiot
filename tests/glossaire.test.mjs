// Glossaire : un clic sur un mot souligné ouvre sa définition sur la page en cours, sans la quitter.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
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

async function page(t, viewport = { width: 1100, height: 800 }) {
  const ctx = await navigateur.newContext({ viewport });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
    await ctx.close();
  });
  return p;
}
const lien = (p, id) => p.locator(`.section-guide a.gl[data-gl="${id}"]`).first();

test('guide commun : le clic ouvre la définition sur place, l’adresse ne change pas', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/commun/`);
  const avant = p.url();
  const a = lien(p, 'cavalier');
  await a.scrollIntoViewIfNeeded();
  assert.equal(await a.getAttribute('aria-haspopup'), 'dialog', 'le mot est annoncé comme ouvrant une fenêtre');
  await a.click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  assert.equal(p.url(), avant, 'aucun changement de page ni d’ancre');
  assert.match(await pop.locator('.gl-pop-titre').innerText(), /cavalier/i);
  assert.match(await pop.locator('.gl-pop-court').innerText(), /capuchon/i);
  assert.equal(await a.getAttribute('aria-expanded'), 'true');
  // la fenêtre est dans la page visible, près du mot
  const boite = await pop.boundingBox();
  assert.ok(boite.x >= 0 && boite.x + boite.width <= 1100, 'fenêtre dans la largeur de l’écran');
  // Échap ferme et rend le focus au mot
  await p.keyboard.press('Escape');
  await pop.waitFor({ state: 'hidden' });
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('data-gl')), 'cavalier', 'focus rendu au mot');
  assert.equal(p.url(), avant);
});

test('un clic ailleurs ferme la définition ; un mot de « Voir aussi » la remplace, « Retour » revient', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/commun/`);
  await lien(p, 'mise-sous-tension').click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  const premier = await pop.locator('.gl-pop-titre').innerText();
  const voir = pop.locator('.gl-pop-voir a.gl').first();
  const cible = await voir.getAttribute('data-gl');
  const avant = p.url();
  await voir.click();
  await p.waitForFunction((titre) => document.querySelector('.gl-pop-titre')?.textContent !== titre, premier);
  assert.equal(p.url(), avant, 'on reste sur la page en suivant un renvoi');
  assert.notEqual(await pop.locator('.gl-pop-titre').innerText(), premier);
  assert.ok(cible);
  await pop.getByRole('button', { name: /Retour/ }).click();
  assert.equal(await pop.locator('.gl-pop-titre').innerText(), premier, 'retour à la définition précédente');
  await p.locator('h1').first().click();
  await pop.waitFor({ state: 'hidden' });
});

test('téléphone : la définition monte du bas de l’écran et se ferme au bouton', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  await p.goto(`${base}/guide/commun/`);
  const a = lien(p, 'multimetre');
  await a.scrollIntoViewIfNeeded();
  await a.click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  const r = await pop.evaluate((e) => ({ pos: getComputedStyle(e).position, bas: e.getBoundingClientRect().bottom, haut: e.getBoundingClientRect().top, larg: e.getBoundingClientRect().width }));
  assert.equal(r.pos, 'fixed');
  assert.ok(Math.abs(r.bas - 844) < 2, 'collée au bas de l’écran');
  assert.ok(r.larg >= 388, 'toute la largeur');
  await pop.getByRole('button', { name: 'Fermer la définition' }).click();
  await pop.waitFor({ state: 'hidden' });
});

test('fiche pièce : les mots sont aussi cliquables', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/piece/msp1/D5/`);
  const a = p.locator('a.gl[data-gl]').first();
  assert.ok(await a.count(), 'la fiche porte au moins un mot du glossaire');
  const avant = p.url();
  await a.click();
  await p.locator('#gl-pop').waitFor({ state: 'visible' });
  assert.equal(p.url(), avant);
});

test('mode Souder : un mot des consignes de l’étape ouvre sa définition sans quitter Souder', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.barre-prog').waitFor();
  await p.locator('details.consignes summary', { hasText: "Consignes de l'étape" }).first().click();
  const a = p.locator('details.consignes[open] a.gl[data-gl]').first();
  await a.scrollIntoViewIfNeeded();
  const avant = p.url();
  await a.click();
  await p.locator('#gl-pop').waitFor({ state: 'visible' });
  assert.equal(p.url(), avant);
  assert.ok(await p.locator('.barre-prog').isVisible(), 'la page de Souder reste en place');
});

test('hors ligne : si les définitions ne se chargent pas, le lien ouvre la page du glossaire', async (t) => {
  const p = await page(t);
  await p.route('**/glossaire.json', (r) => r.abort());
  await p.goto(`${base}/guide/commun/`);
  const a = lien(p, 'cavalier');
  await a.scrollIntoViewIfNeeded();
  await a.click();
  await p.waitForURL(/\/glossaire\/#cavalier$/);
  assert.ok(await p.locator('#cavalier').isVisible(), 'l’entrée du glossaire est affichée');
});

test('page /glossaire/ : toutes les entrées, filtre de recherche, index des références', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/glossaire/`);
  const total = await p.locator('.gl-entree').count();
  assert.ok(total >= 150, `au moins 150 termes (${total})`);
  await p.locator('#gl-filtre').fill('mosfet');
  assert.ok((await p.locator('.gl-entree:visible').count()) < total, 'le filtre réduit la liste');
  assert.ok(await p.locator('.gl-entree#mosfet:visible').count(), 'MOSFET reste affiché');
  await p.locator('#gl-filtre').fill('zzzzzz');
  assert.equal(await p.locator('.gl-entree:visible').count(), 0);
  assert.ok(await p.locator('.gl-aucun').isVisible());
  await p.locator('#gl-filtre').fill('');
  assert.equal(await p.locator('.gl-entree:visible').count(), total);
  assert.ok(await p.locator('.gl-index th[scope="row"]', { hasText: /^R13$/ }).count(), 'index des références généré');
  // sur la page du glossaire, un renvoi descend à l’entrée (pas de fenêtre)
  await p.locator('.gl-entree#cavalier .gl-court a.gl, .gl-entree#cavalier .gl-pied a').first().click().catch(() => {});
  assert.equal(await p.locator('#gl-pop:visible').count(), 0);
});

test('imprimer : les mots du glossaire restent du texte ordinaire (aucune décoration)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/commun/`);
  await p.emulateMedia({ media: 'print' });
  const r = await lien(p, 'cavalier').evaluate((e) => getComputedStyle(e).textDecorationLine);
  assert.equal(r, 'none');
});

test('liens partout : accueil, mode Souder (hors consignes), contrôles et fiches', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.barre-prog').waitFor();
  assert.ok(await p.locator('main a.gl:visible').count(), 'des mots du glossaire sont liés dans l’écran de Souder lui-même');
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  assert.ok(await p.locator('.controle a.gl').count(), 'les contrôles (cases et consignes) portent des liens');
  await p.goto(`${base}/piece/msp1/D5/`);
  assert.ok(await p.locator('.fiche-sens a.gl, .fiche-infos a.gl').count(), 'l’en-tête de la fiche porte des liens');
});
