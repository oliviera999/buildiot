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
const dansEcran = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight && r.bottom > 0; });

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
  const renvoi = p.locator('.gl-entree#cavalier .gl-pied a').first();
  const cible = (await renvoi.getAttribute('href')).slice(1);
  await renvoi.click();
  await p.waitForURL(new RegExp(`/glossaire/#${cible}$`));
  assert.equal(await p.locator('#gl-pop:visible').count(), 0);
  assert.ok(await dansEcran(p.locator(`#${cible}`)), 'l’entrée visée est à l’écran');
});

test('page /glossaire/ : la recherche montre d’abord le mot cherché', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  await p.goto(`${base}/glossaire/`);
  await p.locator('#gl-filtre').fill('cavalier');
  const trouves = await p.locator('.gl-entree:visible').evaluateAll((l) => l.map((e) => e.id));
  assert.equal(trouves[0], 'cavalier', `l’entrée « cavalier » vient en premier (${trouves.slice(0, 4).join(', ')})`);
  assert.ok(trouves.length > 1 && trouves.length < 40, `des résultats, pas toute la page (${trouves.length})`);
  assert.match(await p.locator('.gl-bilan').innerText(), new RegExp(`^${trouves.length} termes`));
  // « Voir aussi » et « Sur le site » ne comptent pas : « guide » ne ramène plus presque tout le glossaire.
  await p.locator('#gl-filtre').fill('guide');
  assert.ok((await p.locator('.gl-entree:visible').count()) < 60, 'recherche « guide » resserrée');
  // sans accent ni majuscule
  await p.locator('#gl-filtre').fill('MULTIMETRE');
  assert.equal(await p.locator('.gl-entree:visible').first().getAttribute('id'), 'multimetre');
  // champ vidé : chaque entrée retrouve sa place
  await p.locator('#gl-filtre').fill('');
  assert.equal(await p.locator('#gl-resultats').isVisible(), false);
  assert.equal(await p.locator('#cavalier').evaluate((e) => e.parentElement.id), 'r-connectique', 'l’entrée est revenue dans sa rubrique');
});

test('page /glossaire/ : une référence se cherche aussi (index filtré, pas masqué)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/glossaire/`);
  await p.locator('#gl-filtre').fill('R13');
  assert.deepEqual(await p.locator('.gl-index tbody tr:visible th').allInnerTexts(), ['R13']);
  assert.equal(await p.locator('.gl-aucun').isVisible(), false, 'pas de « Aucun terme » quand une référence correspond');
  assert.match(await p.locator('.gl-bilan').innerText(), /1 référence/);
  await p.locator('#gl-filtre').fill('');
  assert.ok((await p.locator('.gl-index tbody tr:visible').count()) > 100, 'index entier sans recherche');
});

test('page /glossaire/ : pendant une recherche, un « Voir aussi » ou l’index mène quand même à sa cible', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/glossaire/`);
  const ordre = await p.locator('.gl-entree').evaluateAll((l) => l.map((e) => e.id).join(' '));
  await p.locator('#gl-filtre').fill('mosfet');
  // un renvoi de l’entrée MOSFET vers une entrée que la recherche a masquée
  const renvois = p.locator('.gl-entree#mosfet .gl-pied a');
  let cible = null;
  for (let i = 0; i < (await renvois.count()) && !cible; i++) {
    const id = (await renvois.nth(i).getAttribute('href')).slice(1);
    if (!(await p.locator(`#${id}`).isVisible())) { cible = id; await renvois.nth(i).click(); }
  }
  assert.ok(cible, 'MOSFET renvoie vers au moins une entrée masquée par la recherche');
  await p.waitForURL(new RegExp(`#${cible}$`));
  assert.ok(await dansEcran(p.locator(`#${cible}`)), `« ${cible} » est affichée`);
  assert.equal(await p.locator('#gl-filtre').inputValue(), '', 'la recherche est vidée');
  assert.equal(await p.locator('.gl-entree').evaluateAll((l) => l.map((e) => e.id).join(' ')), ordre, 'les entrées ont retrouvé leur ordre');
  // même chose pour le lien vers l’index des références
  await p.locator('#gl-filtre').fill('mosfet');
  assert.equal(await p.locator('#references').isVisible(), false);
  await p.locator('.gl-compte a').click();
  assert.ok(await dansEcran(p.locator('#references')), 'l’index des références est affiché');
});

test('page /glossaire/ : les mots soulignés y sont des liens ordinaires (pas d’annonce de fenêtre)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/glossaire/`);
  assert.ok(await p.locator('.gl-entree a.gl').count(), 'la page porte des mots soulignés');
  await p.waitForTimeout(100);
  assert.equal(await p.locator('a.gl[aria-haspopup]').count(), 0);
  assert.equal(await p.locator('.gl-entree a.gl').first().evaluate((e) => getComputedStyle(e).cursor), 'pointer');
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

test('aucun lien dans un libellé de formulaire ni une pastille ; les choix de Souder tiennent sur leur ligne', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  const mal = () => p.evaluate(() => [...document.querySelectorAll('a.gl')].filter((a) => {
    if (a.closest('label:not(.case-controle), legend, option, select, button, summary, .pastille')) return true;
    const d = getComputedStyle(a.parentElement).display;
    return /flex|grid/.test(d); // un lien dans un conteneur flex coupe la phrase en colonnes
  }).map((a) => `${a.textContent} dans <${a.parentElement.tagName.toLowerCase()} class="${a.parentElement.className}">`));
  await p.goto(`${base}/souder/n3pp/?carte=1`);
  await p.locator('label.option').first().waitFor();
  assert.deepEqual(await mal(), [], 'Souder, écran de départ');
  const hauteurs = await p.locator('label.option').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().height)));
  assert.ok(hauteurs.length >= 2 && hauteurs.every((h) => h < 60), `chaque choix tient en une ou deux lignes (${hauteurs.join(', ')} px)`);
  // un appui sur le texte du choix coche son bouton
  await p.locator('label.option').nth(1).click({ position: { x: 120, y: 10 } });
  assert.ok(await p.locator('label.option input').nth(1).isChecked(), 'le libellé coche son bouton radio');
  assert.equal(await p.locator('#gl-pop:visible').count(), 0);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.barre-prog').waitFor();
  assert.deepEqual(await mal(), [], 'Souder, étape en cours');
  for (const u of ['/composants/', '/compte/cartes/', '/piece/msp1/D5/', '/guide/commun/', '/explorer/ffp5cs-12v/', '/']) {
    await p.goto(`${base}${u}`);
    assert.deepEqual(await mal(), [], u);
  }
});

test('deux mots ouverts de suite : un seul est marqué « ouvert »', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/commun/`);
  await lien(p, 'cavalier').click();
  await p.locator('#gl-pop').waitFor({ state: 'visible' });
  await lien(p, 'multimetre').click();
  await p.waitForFunction(() => /multim/i.test(document.querySelector('.gl-pop-titre')?.textContent || ''));
  assert.deepEqual(await p.locator('a.gl[aria-expanded="true"]').evaluateAll((l) => l.map((a) => a.dataset.gl)), ['multimetre']);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('a.gl[aria-expanded="true"]').count(), 0);
});

test('Souder : la définition se ferme quand son mot disparaît (changement d’étape)', async (t) => {
  const p = await page(t, { width: 390, height: 844 });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.barre-prog').waitFor();
  const a = p.locator('main .lots a.gl:visible, main .olu-etape a.gl:visible').first();
  await a.scrollIntoViewIfNeeded();
  await a.click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  // on change d’étape par le code de la page (la fenêtre couvre le bas de l’écran du téléphone)
  await p.locator('.etapes-puces .puce').nth(3).evaluate((b) => b.click());
  await pop.waitFor({ state: 'hidden' });
  assert.equal(await p.locator('a.gl[aria-expanded="true"]').count(), 0);
});

test('clavier : Tab après le dernier lien de la définition la ferme et rend le focus au mot', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/guide/commun/`);
  const a = lien(p, 'cavalier');
  await a.scrollIntoViewIfNeeded();
  await a.focus();
  await p.keyboard.press('Enter');
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  for (let i = 0; i < 30 && (await pop.isVisible()); i++) await p.keyboard.press('Tab');
  assert.equal(await pop.isVisible(), false, 'la fenêtre est fermée');
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('data-gl')), 'cavalier', 'focus rendu au mot');
});

test('grand écran : la définition reste dans l’écran, même dépliée et pour un mot en bas de page', async (t) => {
  const p = await page(t, { width: 1280, height: 800 });
  await p.goto(`${base}/guide/commun/`);
  // le dernier mot de la page qui a un niveau « Pourquoi ça compte »
  const a = p.locator('.section-guide a.gl[data-gl="multimetre"]').last();
  await a.scrollIntoViewIfNeeded();
  await a.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().bottom - innerHeight + 30)); // le mot au ras du bas de l’écran
  await a.click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  const bords = () => pop.evaluate((e) => { const r = e.getBoundingClientRect(); return { haut: Math.round(r.top), bas: Math.round(r.bottom), vue: innerHeight, page: document.documentElement.scrollHeight }; });
  let r = await bords();
  assert.ok(r.haut >= 0 && r.bas <= r.vue, `fenêtre dans l’écran à l’ouverture (${r.haut} à ${r.bas} sur ${r.vue})`);
  for (const d of await pop.locator('details summary').all()) await d.click();
  await p.waitForTimeout(100);
  r = await bords();
  assert.ok(r.haut >= 0 && r.bas <= r.vue, `fenêtre dans l’écran une fois dépliée (${r.haut} à ${r.bas} sur ${r.vue})`);
});

test('les définitions sont chargées d’avance, et la ligne « aussi » ne répète pas le titre', async (t) => {
  const p = await page(t);
  const demande = p.waitForRequest('**/glossaire.json', { timeout: 10000 });
  await p.goto(`${base}/guide/commun/`);
  await demande; // sans aucun clic
  await lien(p, 'cavalier').click();
  const pop = p.locator('#gl-pop');
  await pop.waitFor({ state: 'visible' });
  assert.match(await pop.locator('.gl-pop-titre').innerText(), /capuchon/, 'le titre porte déjà « capuchon »');
  const aussi = await pop.locator('.gl-pop-aussi').innerText();
  assert.ok(!/capuchon|jumper/.test(aussi), `la ligne « aussi » ne le répète pas (${aussi})`);
  assert.match(aussi, /JP/);
});
