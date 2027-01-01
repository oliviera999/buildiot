// Page Composants dans un vrai navigateur, sous la CSP réelle de deploy/.htaccess.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
// La CSP finale vient de deploy/.htaccess (jamais recopiée ici) et est injectée par une route.
const CSP = readFileSync(join(RACINE, 'deploy/.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const TELEPHONE = { width: 390, height: 844 };
const ORDINATEUR = { width: 1280, height: 800 };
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
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** Page /composants/ chargée ; à la fin du test, aucune erreur console, aucune erreur JavaScript, aucune requête échouée. */
async function ouvrir(t, viewport = ORDINATEUR, options = {}) {
  const ctx = await navigateur.newContext({ viewport, ...options });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(`pageerror : ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });
  p.on('requestfailed', (r) => erreurs.push(`requête échouée : ${r.url()}`));
  p.on('response', (r) => { if (r.status() >= 400) erreurs.push(`HTTP ${r.status()} : ${r.url()}`); });
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur console (CSP comprise)');
    await ctx.close();
  });
  await p.goto(`${base}/composants/`);
  await p.locator('#comp-corps tr').first().waitFor();
  return p;
}

const LIGNES = '#comp-corps tr:not([hidden])';
const resume = (p) => p.locator('#comp-resume').textContent();
/** Nombres du résumé : « 4 cartes · 46 composants différents · 374 pièces au total · 374 à se fournir ». */
const chiffres = async (p) => {
  const m = (await resume(p)).match(/^(\d+) cartes? · (\d+) composants? différents? · (\d+) pièces? au total · (\d+) à se fournir$/);
  assert.ok(m, `résumé lisible : ${await resume(p)}`);
  return { cartes: +m[1], composants: +m[2], pieces: +m[3], fournir: +m[4] };
};
/** Noms (1re cellule, valeur en gras) des lignes affichées. */
const noms = (p) => p.locator(`${LIGNES} .comp-valeur`).allTextContents();
/** Ligne du tableau dont la valeur affichée est exactement ce texte (la première s'il y en a plusieurs). */
const ligne = (p, valeur) => p.locator(LIGNES).filter({ has: p.locator('.comp-valeur', { hasText: new RegExp(`^${valeur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first();
const filtre = (p, nom) => p.locator(`[data-filtre="${nom}"]`);
const carte = (p, id) => p.locator(`[data-carte="${id}"]`);

test('téléphone : aucun débordement, « J\'en ai déjà » et « À se fournir » visibles sans défiler de côté', async (t) => {
  const p = await ouvrir(t, TELEPHONE);
  const mesure = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, ecran: innerWidth }));
  assert.ok(mesure.page <= mesure.ecran, `page de ${mesure.page} px pour un écran de ${mesure.ecran} px`);
  const premiere = p.locator(LIGNES).first();
  for (const cible of [premiere.locator('input[type="number"]'), premiere.locator('.fournir')]) {
    await cible.scrollIntoViewIfNeeded();
    const b = await cible.boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 390, `dans l'écran : de ${b.x} à ${b.x + b.width} px`);
    assert.equal(await p.evaluate(() => scrollX), 0, 'la page ne défile pas de côté');
  }
  // Le nom de la colonne est écrit devant chaque nombre de la carte.
  const libelles = await premiere.locator('td.num').evaluateAll((tds) => tds.map((td) => getComputedStyle(td, '::before').content));
  assert.deepEqual(libelles, ['"Quantité"', '"J\'en ai déjà"', '"À se fournir"']);
  // Le champ est assez grand pour le doigt.
  const champ = await premiere.locator('input[type="number"]').boundingBox();
  assert.ok(champ.height >= 44, `champ de ${champ.height} px de haut`);
});

test('tablette et ordinateur : le tableau tient dans la page ou défile dans son enveloppe', async (t) => {
  for (const viewport of [{ width: 768, height: 900 }, ORDINATEUR]) {
    const p = await ouvrir(t, viewport);
    const mesure = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, ecran: innerWidth }));
    assert.ok(mesure.page <= mesure.ecran, `${viewport.width} px : page de ${mesure.page} px`);
    const enTete = p.locator('.comp-table th', { hasText: 'À se fournir' });
    await enTete.scrollIntoViewIfNeeded();
    const b = await enTete.boundingBox();
    assert.ok(b.x + b.width <= viewport.width, `${viewport.width} px : « À se fournir » finit à ${b.x + b.width} px`);
    // L'enveloppe est celle de site.css, rendue atteignable au clavier par habillage.js.
    assert.equal(await p.locator('.tableau.comp-enveloppe').getAttribute('tabindex'), '0');
  }
});

/** Numéro de la ligne affichée qui contient le curseur (-1 : le curseur a quitté le tableau). */
const ligneDuCurseur = (p) => p.evaluate((sel) => [...document.querySelectorAll(sel)].indexOf(document.activeElement.closest('tr')), LIGNES);
/** Tab jusqu'au prochain champ de stock (« Alternatives » et les liens des repères s'arrêtent avant lui). */
async function champSuivant(p) {
  for (let i = 0; i < 30; i++) {
    await p.keyboard.press('Tab');
    if (await p.evaluate(() => document.activeElement.matches('#comp-corps input[type="number"]'))) return;
  }
  assert.fail('aucun champ de stock atteint au clavier');
}

test('saisie du stock : le curseur reste dans le tableau et passe à la ligne suivante', async (t) => {
  const p = await ouvrir(t);
  const champs = p.locator(`${LIGNES} input[type="number"]`);
  await champs.nth(0).evaluate((el) => { el.focus(); el.select(); });
  await p.keyboard.type('5');
  await p.keyboard.press('Tab');
  assert.equal(await ligneDuCurseur(p), 1, 'Tab mène à la ligne suivante, pas au début de la page');
  await champSuivant(p);
  assert.equal(await champs.nth(1).evaluate((el) => el === document.activeElement), true, 'le champ suivant est celui de la ligne suivante');
  await p.keyboard.type('2');
  await champSuivant(p);
  assert.equal(await champs.nth(2).evaluate((el) => el === document.activeElement), true);
  // La ligne et le résumé ont suivi, sans refaire le tableau.
  const l0 = p.locator(LIGNES).nth(0);
  const total = Number(await l0.locator('td.num').first().textContent());
  assert.equal(Number(await l0.locator('.fournir').textContent()), Math.max(0, total - 5));
  assert.equal((await chiffres(p)).fournir, 374 - 5 - 2);
  // Entrée valide la saisie et garde le curseur dans le champ.
  await p.keyboard.type('3');
  await p.keyboard.press('Enter');
  assert.equal(await champs.nth(2).evaluate((el) => el === document.activeElement), true, 'Entrée garde le curseur dans le champ');
  assert.equal((await chiffres(p)).fournir, 374 - 5 - 2 - 3);
});

test('alternatives : un bloc déplié le reste après une saisie, un filtre ou un changement de cartes', async (t) => {
  const p = await ouvrir(t);
  const bloc = ligne(p, '10 kΩ').locator('details.alt').first();
  await bloc.locator('summary').click();
  assert.equal(await bloc.evaluate((el) => el.open), true);
  const champ = ligne(p, '10 kΩ').locator('input[type="number"]');
  await champ.fill('4');
  await champ.press('Tab');
  assert.equal(await bloc.evaluate((el) => el.open), true, 'ouvert après une saisie de stock');
  await filtre(p, 'famille').selectOption('resistances');
  assert.equal(await ligne(p, '10 kΩ').locator('details.alt').first().evaluate((el) => el.open), true, 'ouvert après un filtre');
  await carte(p, 'msp1').fill('3');
  assert.equal(await ligne(p, '10 kΩ').locator('details.alt').first().evaluate((el) => el.open), true, 'ouvert après un changement de cartes');
  assert.equal(await p.locator(`${LIGNES} details.alt[open]`).count(), 1, 'les autres blocs restent repliés');
});

test('« Déplier les alternatives » : le bouton dit toujours vrai, même après un filtre', async (t) => {
  const p = await ouvrir(t);
  const bouton = p.locator('[data-action="alternatives"]');
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  assert.equal((await bouton.textContent()).trim(), 'Déplier les alternatives');
  await bouton.click();
  assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
  assert.equal((await bouton.textContent()).trim(), 'Replier les alternatives');
  const ouverts = async () => ({ ouverts: await p.locator(`${LIGNES} details.alt[open]`).count(), tous: await p.locator(`${LIGNES} details.alt`).count() });
  let e = await ouverts();
  assert.ok(e.tous > 10 && e.ouverts === e.tous, `tout est déplié : ${e.ouverts} sur ${e.tous}`);
  await filtre(p, 'famille').selectOption('condensateurs');
  e = await ouverts();
  assert.ok(e.tous > 0 && e.ouverts === e.tous, `encore déplié après un filtre : ${e.ouverts} sur ${e.tous}`);
  assert.equal((await bouton.textContent()).trim(), 'Replier les alternatives');
  await bouton.click();
  await filtre(p, 'famille').selectOption('');
  e = await ouverts();
  assert.equal(e.ouverts, 0, 'tout est replié');
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  assert.equal((await bouton.textContent()).trim(), 'Déplier les alternatives');
});

test('un repère à deux tolérances selon la carte : chaque groupe nomme sa carte et son nombre', async (t) => {
  const p = await ouvrir(t);
  const groupes = async (valeur) => (await ligne(p, valeur).locator('.comp-tol').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim());
  // R39 : hors circuit sur msp1 et n3pp, précis sur ffp5cs 12 V.
  const r39 = (await groupes('18 kΩ')).filter((x) => x.includes('R39'));
  assert.equal(r39.length, 2, `deux groupes pour R39 : ${r39.join(' | ')}`);
  assert.match(r39.find((x) => x.startsWith('Tolérant')), /R39 \(msp1, n3pp\) · 2 pièces$/);
  assert.match(r39.find((x) => x.startsWith('Précis')), /R39 \(ffp5cs 12 V\) · 1 pièce$/);
  // R58 sur la ligne 100 kΩ : même règle, et la somme des groupes fait la quantité de la ligne.
  const cent = await groupes('100 kΩ');
  assert.equal(cent.filter((x) => /R58 \([^)]+\)/.test(x)).length, 2, cent.join(' | '));
  const somme = cent.reduce((s, x) => s + Number(x.match(/· (\d+) pièces?$/)[1]), 0);
  assert.equal(somme, Number(await ligne(p, '100 kΩ').locator('td.num').first().textContent()));
  // Le bloc « Alternatives » nomme la carte lui aussi.
  assert.ok((await ligne(p, '18 kΩ').locator('details.alt summary').allTextContents()).some((x) => x.includes('R39 (ffp5cs 12 V)')));
  // Une seule carte choisie : plus d'ambiguïté, plus de nom de carte.
  await p.locator('[data-action="aucune"]').click();
  await carte(p, 'ffp5cs-12v').fill('1');
  const seule = (await groupes('18 kΩ')).filter((x) => x.includes('R39'));
  assert.equal(seule.length, 1);
  assert.match(seule[0], /^Précis 18 kΩ ±1 %.*\[calculé\] R39$/);
});

test('« Précis seulement » et « Tolérant seulement » : on ne voit et on ne compte que cette classe', async (t) => {
  const p = await ouvrir(t);
  const tout = await chiffres(p);
  const etiquettes = () => p.locator(`${LIGNES} .comp-tol .etiquette`).allTextContents();
  /** Somme des quantités affichées, et des « pièces » annoncées par les groupes quand la ligne en a plusieurs. */
  const sommeLignes = async () => (await p.locator(`${LIGNES} td[data-col="Quantité"]`).allTextContents()).reduce((s, x) => s + Number(x), 0);

  await filtre(p, 'classe').selectOption('precis');
  const precis = await chiffres(p);
  assert.ok((await etiquettes()).length > 0);
  assert.deepEqual([...new Set(await etiquettes())], ['Précis'], 'aucune étiquette « Tolérant »');
  assert.equal(await sommeLignes(), precis.pieces, 'le résumé compte ce que montrent les lignes');
  assert.equal(precis.fournir, precis.pieces);

  await filtre(p, 'classe').selectOption('tolerant');
  const tolerant = await chiffres(p);
  assert.deepEqual([...new Set(await etiquettes())], ['Tolérant'], 'aucune étiquette « Précis »');
  assert.equal(await sommeLignes(), tolerant.pieces);
  // Aucune pièce sans tolérance dans une liste filtrée par classe.
  assert.equal(await p.locator(`${LIGNES} .comp-tol:not(:has(.etiquette))`).count(), 0);

  // Une pièce est précise ou tolérante, jamais les deux : 153 pièces ont une tolérance.
  assert.equal(precis.pieces + tolerant.pieces, 153);
  assert.ok(precis.pieces + tolerant.pieces < tout.pieces);
  // Ligne 100 kΩ en « Précis seulement » : la quantité est celle des pièces précises, pas de toute la ligne.
  await filtre(p, 'classe').selectOption('');
  const touteLaLigne = Number(await ligne(p, '100 kΩ').locator('td.num').first().textContent());
  await filtre(p, 'classe').selectOption('precis');
  const precises = Number(await ligne(p, '100 kΩ').locator('td.num').first().textContent());
  assert.ok(precises > 0 && precises < touteLaLigne, `${precises} précises sur ${touteLaLigne}`);
  assert.equal(Number(await ligne(p, '100 kΩ').locator('.fournir').textContent()), precises);
});

/** Télécharge le CSV : rend le texte brut et ses lignes découpées en cellules (« ; », guillemets doublés). */
async function csv(p) {
  const [envoi] = await Promise.all([p.waitForEvent('download'), p.locator('[data-action="csv"]').click()]);
  assert.equal(envoi.suggestedFilename(), 'composants-n3-universal.csv');
  const brut = readFileSync(await envoi.path(), 'utf8');
  const lignes = brut.replace(/^\ufeff/, '').split('\r\n').filter(Boolean).map((ligne) => {
    const cellules = [];
    let m;
    const motif = /"((?:[^"]|"")*)"|([^;"]*)(?=;|$)/y;
    let i = 0;
    while (i <= ligne.length) {
      motif.lastIndex = i;
      m = motif.exec(ligne);
      assert.ok(m, `cellule lisible dans : ${ligne}`);
      cellules.push(m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]);
      i = motif.lastIndex + 1;
    }
    return cellules;
  });
  return { brut, lignes };
}

test('CSV : BOM, point-virgule, colonnes, repères, aucune cellule lue comme une formule', async (t) => {
  const p = await ouvrir(t, ORDINATEUR, { acceptDownloads: true });
  await carte(p, 'msp1').fill('2');
  await ligne(p, '10 kΩ').locator('input[type="number"]').fill('7');
  await ligne(p, '10 kΩ').locator('input[type="number"]').press('Tab');
  const { brut, lignes } = await csv(p);
  assert.equal(brut.charCodeAt(0), 0xfeff, 'BOM UTF-8 en tête');
  assert.ok(brut.includes('\r\n') && !/[^\r]\n/.test(brut), 'fins de ligne CRLF');
  const [enTete, ...reste] = lignes;
  const note = reste.pop();
  assert.deepEqual(enTete, ['Famille', 'Composant', 'Empreinte', 'Repères', 'Précis ou tolérant', 'Alternatives', 'msp1 (2 cartes)', 'n3pp (1 carte)', 'ffp5cs 230 V (1 carte)', 'ffp5cs 12 V (1 carte)', 'Quantité', "J'en ai déjà", 'À se fournir']);
  assert.equal(reste.length, await p.locator(LIGNES).count(), 'une ligne par ligne du tableau');
  const col = Object.fromEntries(enTete.map((nom, i) => [nom, i]));
  for (const l of reste) {
    assert.equal(l.length, enTete.length, `autant de cellules que de colonnes : ${l.join(' ; ')}`);
    for (const c of l) assert.doesNotMatch(c, /^[=+\-@\t\r]/, `cellule qu'un tableur lirait comme une formule : ${c}`);
    assert.notEqual(l[col['Repères']], '', `repères de ${l[col.Composant]}`);
    assert.notEqual(l[col.Famille], '');
    // Les nombres par carte font la quantité ; le reste à fournir suit le stock.
    const parCarte = ['msp1 (2 cartes)', 'n3pp (1 carte)', 'ffp5cs 230 V (1 carte)', 'ffp5cs 12 V (1 carte)'].reduce((s, nom) => s + Number(l[col[nom]]), 0);
    assert.equal(parCarte, Number(l[col['Quantité']]));
    assert.equal(Number(l[col['À se fournir']]), Math.max(0, Number(l[col['Quantité']]) - Number(l[col["J'en ai déjà"]])));
  }
  // Les nombres sont écrits sans guillemets (le tableur les additionne).
  assert.match(brut, /;\d+;\d+;\d+\r\n/);
  // « +5V » est gardé, protégé par une apostrophe.
  assert.ok(reste.some((l) => l[col.Composant] === "'+5V"), 'le point de test +5V est protégé');
  assert.ok(brut.includes(`"'+5V"`));
  const dixK = reste.find((l) => l[col.Composant] === '10 kΩ');
  assert.equal(dixK[col.Famille], 'Résistances');
  assert.equal(dixK[col["J'en ai déjà"]], '7');
  assert.match(dixK[col['Repères']], /R5 à R8/);
  assert.match(dixK[col['Précis ou tolérant']], /R23, R47, \d+ pièces : tolérant : 4,7–10 kΩ \[estimé\]/);
  // Les trous de fixation et les points de test gardent leurs repères.
  assert.match(reste.find((l) => l[col.Composant] === 'M3')[col['Repères']], /^H1 à H4/);
  // Dernière ligne : les cartes et les filtres.
  assert.equal(note.length, 1);
  assert.equal(note[0], 'Liste faite pour : msp1 × 2, n3pp × 1, ffp5cs 230 V × 1, ffp5cs 12 V × 1. Aucun filtre : tous les composants.');
});

test('CSV filtré : seules les lignes affichées, et la dernière ligne nomme les filtres', async (t) => {
  const p = await ouvrir(t, ORDINATEUR, { acceptDownloads: true });
  await carte(p, 'n3pp').fill('0');
  await filtre(p, 'famille').selectOption('resistances');
  await filtre(p, 'classe').selectOption('precis');
  await filtre(p, 'texte').fill('100k');
  await filtre(p, 'manque').check();
  const { lignes } = await csv(p);
  const [enTete, ...reste] = lignes;
  const note = reste.pop();
  assert.ok(!enTete.some((c) => c.startsWith('n3pp')), 'pas de colonne pour une carte non choisie');
  assert.deepEqual(reste.map((l) => l[1]), ['100 kΩ']);
  assert.doesNotMatch(reste[0][4], /tolérant/, 'seuls les groupes précis sont écrits');
  assert.equal(note[0], 'Liste faite pour : msp1 × 1, ffp5cs 230 V × 1, ffp5cs 12 V × 1. Filtres : famille « Résistances », précis seulement, recherche « 100k », seulement ce qui manque.');
});

test('tri : dans chaque famille, du plus petit au plus grand', async (t) => {
  const p = await ouvrir(t);
  await filtre(p, 'famille').selectOption('resistances');
  assert.deepEqual(await noms(p), ['220 Ω', '470 Ω', '1 kΩ', '2 kΩ', '4,7 kΩ', '10 kΩ', '18 kΩ', '100 kΩ']);
  await filtre(p, 'famille').selectOption('condensateurs');
  assert.deepEqual(await noms(p), ['100 nF', '10 µF / 25 V', '100 µF / 16 V', '100 µF / 16 V', '220 µF / 16 V', '470 µF / 16 V', '470 µF / 25 V', '1000 µF / 16 V']);
  // Les familles gardent leur ordre : résistances, condensateurs, diodes…
  await filtre(p, 'famille').selectOption('');
  const tous = await noms(p);
  assert.ok(tous.indexOf('100 kΩ') < tous.indexOf('100 nF') && tous.indexOf('1000 µF / 16 V') < tous.indexOf('1N5822'));
});

test('données : seuls les champs lus par la page partent au navigateur', async (t) => {
  const p = await ouvrir(t);
  const d = await p.evaluate(() => JSON.parse(document.getElementById('donnees-composants').textContent));
  assert.deepEqual(Object.keys(d).sort(), ['familles', 'profils']);
  const champsProfil = new Set(d.profils.flatMap((x) => Object.keys(x)));
  assert.deepEqual([...champsProfil].sort(), ['id', 'nom', 'pieces', 'sansFiche']);
  assert.deepEqual(d.profils.map((x) => x.sansFiche), [[], [], [], []], 'chaque pièce posée a sa fiche');
  const champs = new Set(d.profils.flatMap((x) => x.pieces.flatMap((y) => Object.keys(y))));
  assert.deepEqual([...champs].sort(), ['al', 'e', 'f', 'l', 'n', 'ref', 't', 'tp', 'v']);
  assert.equal(d.profils.reduce((s, x) => s + x.pieces.length, 0), 374);
});

test('recherche : accents, majuscules, unités collées, virgule ou point, nom de famille, repère entier', async (t) => {
  const p = await ouvrir(t);
  const chercher = async (texte) => {
    await filtre(p, 'texte').fill(texte);
    return noms(p);
  };
  const resistances = ['220 Ω', '470 Ω', '1 kΩ', '2 kΩ', '4,7 kΩ', '10 kΩ', '18 kΩ', '100 kΩ'];
  // Nom de la famille, avec ou sans accent, en entier ou en partie.
  // (La recherche ramène aussi la LED et l'IRF4905 : leurs alternatives parlent de résistance.)
  for (const q of ['resistance', 'Résistances', 'RESIST']) {
    const trouves = await chercher(q);
    assert.deepEqual(trouves.slice(0, 8), resistances, `« ${q} » trouve toutes les résistances`);
    assert.ok(trouves.length <= 10, `« ${q} » : ${trouves.join(', ')}`);
  }
  assert.equal((await chercher('condensateur')).length, 8);
  assert.deepEqual(await chercher('diode'), ['1.5KE6.8A', '1.5KE18A', '1N4744A', '1N5822', 'BAT85', 'verte']);
  // Valeur : unité collée ou non, virgule ou point, µ de toutes les formes.
  for (const q of ['4,7kΩ', '4,7 kΩ', '4.7k', '4,7 KΩ']) assert.ok((await chercher(q)).includes('4,7 kΩ'), `« ${q} » trouve 4,7 kΩ`);
  for (const q of ['100nF', '100 nf', '100n']) assert.ok((await chercher(q)).includes('100 nF'), `« ${q} » trouve 100 nF`);
  for (const q of ['uF', 'µF', 'μF']) {
    const trouves = await chercher(q);
    assert.ok(trouves.includes('10 µF / 25 V'), `« ${q} » trouve les condensateurs en µF`);
    assert.ok(!trouves.includes('10 kΩ'), `« ${q} » ne trouve pas « 5 % suffit »`);
  }
  // Un nombre n'est pas coupé : 100 ne trouve ni 1000 µF ni l'empreinte « P10.16mm ».
  const cent = await chercher('100');
  assert.ok(cent.includes('100 kΩ') && cent.includes('100 nF') && !cent.includes('1000 µF / 16 V'));
  assert.ok(!(await chercher('10')).includes('220 Ω'));
  // Classe, sans accent.
  assert.ok((await chercher('tolerant')).length > 5);
  assert.ok((await chercher('precis')).length > 2);
  // Repère par mot entier : R1 ne ramène pas R13, R14…
  assert.deepEqual(await chercher('R1'), ['470 Ω']);
  assert.deepEqual(await chercher('r39'), ['18 kΩ']);
  assert.deepEqual(await chercher('R21'), ['220 Ω'], 'un repère caché dans « R20, R21 » ou « R5 à R8 » est trouvé');
  assert.deepEqual(await chercher('r7'), ['10 kΩ']);
  // Plusieurs mots : tous doivent être dans la ligne.
  // (4,7 kΩ est trouvé aussi : une de ses plages va jusqu'à 10 kΩ.)
  assert.deepEqual(await chercher('resistance 10k'), ['4,7 kΩ', '10 kΩ']);
  assert.deepEqual(await chercher('10k precis'), ['10 kΩ']);
  assert.deepEqual(await chercher('bornier_5.08'), ['Bornier_5.08', 'Bornier_5.08', 'Bornier_5.08']);
  assert.equal((await chercher('cavalier')).length, 8, 'toute la famille « Borniers et cavaliers »');
  assert.deepEqual(await chercher('4905'), ['IRF4905']);
  assert.deepEqual(await chercher('+5v'), ['+5V']);
  // Rien ne correspond : message clair, résumé à zéro.
  assert.deepEqual(await chercher('zzz'), []);
  assert.equal(await p.locator(LIGNES).count(), 1);
  assert.equal((await p.locator(LIGNES).textContent()).trim(), 'Aucun composant ne correspond.');
  assert.equal((await chiffres(p)).composants, 0);
});

test('nombres bornés : le champ montre le nombre retenu, cartes de 0 à 50, stock de 0 à 9999', async (t) => {
  const p = await ouvrir(t);
  for (const [saisie, retenu] of [['-2', '0'], ['2.7', '2'], ['999', '50'], ['', '0'], ['7', '7']]) {
    await carte(p, 'msp1').fill(saisie);
    await carte(p, 'msp1').press('Tab');
    assert.equal(await carte(p, 'msp1').inputValue(), retenu, `cartes : « ${saisie} » → ${retenu}`);
    assert.equal((await chiffres(p)).cartes, 3 + Number(retenu));
  }
  const champ = ligne(p, '10 kΩ').locator('input[type="number"]');
  for (const [saisie, retenu] of [['-5', '0'], ['3.9', '3'], ['99999999999999999999', '9999'], ['12', '12']]) {
    await champ.fill(saisie);
    await champ.press('Enter');
    assert.equal(await champ.inputValue(), retenu, `stock : « ${saisie} » → ${retenu}`);
  }
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('buildiot-composants-cartes'))), { msp1: 7, n3pp: 1, 'ffp5cs-230v': 1, 'ffp5cs-12v': 1 });
  assert.deepEqual(Object.values(await p.evaluate(() => JSON.parse(localStorage.getItem('buildiot-composants-stock')))), [12]);
});

test('stockage abîmé : les nombres lus sont bornés, la page marche et enregistre de nouveau', async (t) => {
  const p = await ouvrir(t);
  const cle = await p.evaluate(() => {
    const premiere = document.querySelector('#comp-corps tr input');
    premiere.value = 3;
    premiere.dispatchEvent(new Event('change', { bubbles: true }));
    return Object.keys(JSON.parse(localStorage.getItem('buildiot-composants-stock')))[0];
  });
  assert.match(cle, /^resistances\|220\|R_Axial/, 'clé de stock : famille|valeur|empreinte');
  // Valeurs absurdes dans les deux clés.
  await p.evaluate((c) => {
    localStorage.setItem('buildiot-composants-cartes', '{"msp1":"abc","n3pp":-4,"ffp5cs-230v":1e9,"ffp5cs-12v":2.5,"inconnu":12}');
    localStorage.setItem('buildiot-composants-stock', JSON.stringify({ [c]: 1e20, autre: 'abc', negatif: -3 }));
  }, cle);
  await p.reload();
  await p.locator(LIGNES).first().waitFor();
  assert.deepEqual(
    await p.locator('[data-carte]').evaluateAll((champs) => champs.map((i) => [i.dataset.carte, i.value])),
    [['msp1', '1'], ['n3pp', '0'], ['ffp5cs-230v', '50'], ['ffp5cs-12v', '2']],
  );
  assert.equal((await chiffres(p)).cartes, 53);
  assert.equal(await p.locator(LIGNES).first().locator('input[type="number"]').inputValue(), '9999');
  assert.doesNotMatch(await p.locator('#contenu').textContent(), /NaN|undefined|Infinity|e\+\d/);
  // Stock ou cartes enregistrés sous une autre forme (tableau, texte, JSON illisible) : repart de zéro, puis enregistre.
  for (const abime of ['[1,2,3]', '"texte"', '{oups', 'null', '12']) {
    await p.evaluate((v) => {
      localStorage.setItem('buildiot-composants-stock', v);
      localStorage.setItem('buildiot-composants-cartes', v);
    }, abime);
    await p.reload();
    await p.locator(LIGNES).first().waitFor();
    assert.deepEqual(await chiffres(p), { cartes: 4, composants: 46, pieces: 374, fournir: 374 }, `stockage « ${abime} »`);
    const champ = p.locator(LIGNES).first().locator('input[type="number"]');
    await champ.fill('2');
    await champ.press('Tab');
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('buildiot-composants-stock'))), { [cle]: 2 }, `après « ${abime} », la saisie est enregistrée`);
  }
});

test('choix des cartes : une de chaque par défaut, quantités qui suivent, choix gardé au rechargement', async (t) => {
  const p = await ouvrir(t);
  assert.deepEqual(await chiffres(p), { cartes: 4, composants: 46, pieces: 374, fournir: 374 });
  const quantite = async (valeur) => Number(await ligne(p, valeur).locator('td[data-col="Quantité"]').textContent());
  const avant = await quantite('10 kΩ');
  await carte(p, 'msp1').fill('3');
  assert.equal((await chiffres(p)).cartes, 6);
  assert.equal((await chiffres(p)).pieces, 374 + 2 * 86, 'deux cartes msp1 de plus : 2 × 86 pièces');
  assert.ok((await quantite('10 kΩ')) > avant);
  assert.match(await ligne(p, '10 kΩ').locator('.comp-profils').textContent(), /^msp1 : \d+ · n3pp : \d+ · ffp5cs 230 V : \d+ · ffp5cs 12 V : \d+$/);
  // Aucune carte : message clair, tableau vide.
  await p.locator('[data-action="aucune"]').click();
  assert.equal(await resume(p), 'Aucune carte choisie : ajoute au moins une carte.');
  assert.deepEqual(await noms(p), []);
  assert.deepEqual(await p.locator('[data-carte]').evaluateAll((c) => c.map((i) => i.value)), ['0', '0', '0', '0']);
  // Une seule carte : ses pièces seulement, et le choix reste après rechargement.
  await carte(p, 'n3pp').fill('2');
  assert.deepEqual(await chiffres(p), { cartes: 2, composants: await p.locator(LIGNES).count(), pieces: 2 * 78, fournir: 2 * 78 });
  assert.match(await ligne(p, '10 kΩ').locator('.comp-profils').textContent(), /^n3pp : \d+$/);
  await p.reload();
  await p.locator(LIGNES).first().waitFor();
  assert.deepEqual(await p.locator('[data-carte]').evaluateAll((c) => c.map((i) => i.value)), ['0', '2', '0', '0']);
  assert.equal((await chiffres(p)).pieces, 2 * 78);
  // « Une de chaque » remet le départ.
  await p.locator('[data-action="toutes"]').click();
  assert.deepEqual(await chiffres(p), { cartes: 4, composants: 46, pieces: 374, fournir: 374 });
});

test('filtre par famille : chaque famille a ses lignes, et leur somme fait le tout', async (t) => {
  const p = await ouvrir(t);
  const familles = await filtre(p, 'famille').locator('option').evaluateAll((o) => o.map((x) => [x.value, x.textContent.trim()]));
  assert.deepEqual(familles.map((f) => f[0]), ['', 'resistances', 'condensateurs', 'diodes-led', 'transistors-regulateurs', 'connecteurs', 'borniers-cavaliers', 'divers']);
  let composants = 0;
  let pieces = 0;
  for (const [id, titre] of familles.slice(1)) {
    await filtre(p, 'famille').selectOption(id);
    const c = await chiffres(p);
    assert.ok(c.composants > 0, `${titre} : au moins une ligne`);
    assert.equal(c.composants, await p.locator(LIGNES).count());
    composants += c.composants;
    pieces += c.pieces;
  }
  assert.deepEqual({ composants, pieces }, { composants: 46, pieces: 374 });
  await filtre(p, 'famille').selectOption('transistors-regulateurs');
  assert.deepEqual(await noms(p), ['BC337-40', 'IRF4905', 'LD1117V33']);
  // Famille et classe ensemble, sans résultat : message clair.
  await filtre(p, 'classe').selectOption('precis');
  assert.deepEqual(await noms(p), []);
  assert.equal((await p.locator(LIGNES).textContent()).trim(), 'Aucun composant ne correspond.');
});

test('stock : « À se fournir » suit la saisie, la ligne change de couleur, tout est gardé au rechargement', async (t) => {
  const p = await ouvrir(t);
  const l = ligne(p, '10 kΩ');
  const quantite = Number(await l.locator('td[data-col="Quantité"]').textContent());
  await l.locator('input[type="number"]').fill(String(quantite - 4));
  await l.locator('input[type="number"]').press('Tab');
  assert.equal(await l.locator('.fournir').textContent(), '4');
  assert.equal(await l.evaluate((tr) => tr.classList.contains('manque')), true);
  assert.equal((await chiffres(p)).fournir, 374 - (quantite - 4));
  // Plus de stock que de besoin : rien à fournir, jamais de nombre négatif.
  const m = ligne(p, '100 nF');
  await m.locator('input[type="number"]').fill('500');
  await m.locator('input[type="number"]').press('Tab');
  assert.equal(await m.locator('.fournir').textContent(), '0');
  assert.equal(await m.evaluate((tr) => tr.classList.contains('manque')), false);
  await p.reload();
  await p.locator(LIGNES).first().waitFor();
  assert.equal(await ligne(p, '10 kΩ').locator('input[type="number"]').inputValue(), String(quantite - 4));
  assert.equal(await ligne(p, '10 kΩ').locator('.fournir').textContent(), '4');
  assert.equal(await ligne(p, '100 nF').locator('input[type="number"]').inputValue(), '500');
  // Remettre 0 retire la ligne du stockage.
  await ligne(p, '100 nF').locator('input[type="number"]').fill('0');
  await ligne(p, '100 nF').locator('input[type="number"]').press('Tab');
  assert.equal(Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem('buildiot-composants-stock')))).length, 1);
});

test('« Seulement ce qui manque » : les lignes complètes sortent de la liste, même pendant la saisie', async (t) => {
  const p = await ouvrir(t);
  const complet = async (valeur) => {
    const l = ligne(p, valeur);
    await l.locator('input[type="number"]').fill(await l.locator('td[data-col="Quantité"]').textContent());
    await l.locator('input[type="number"]').press('Tab');
  };
  await complet('220 Ω');
  await complet('1 kΩ');
  assert.equal((await chiffres(p)).composants, 46);
  await filtre(p, 'manque').check();
  assert.equal((await chiffres(p)).composants, 44);
  assert.ok(!(await noms(p)).includes('220 Ω') && !(await noms(p)).includes('1 kΩ'));
  assert.equal((await chiffres(p)).fournir, (await chiffres(p)).pieces, 'il ne reste que des lignes à fournir');
  // Compléter une ligne pendant que le filtre est coché : elle sort, le curseur passe à la ligne suivante.
  const champ = ligne(p, '470 Ω').locator('input[type="number"]');
  await champ.evaluate((el) => { el.focus(); el.select(); });
  await p.keyboard.type(await ligne(p, '470 Ω').locator('td[data-col="Quantité"]').textContent());
  await p.keyboard.press('Tab');
  assert.ok(!(await noms(p)).includes('470 Ω'));
  assert.equal((await chiffres(p)).composants, 43);
  assert.equal(await ligneDuCurseur(p), 0, 'le curseur est sur la ligne qui suivait (2 kΩ, devenue la première)');
  assert.equal((await noms(p))[0], '2 kΩ');
  await filtre(p, 'manque').uncheck();
  assert.equal((await chiffres(p)).composants, 46);
  // Tout compléter dans une famille : « Aucun composant ne correspond. »
  await filtre(p, 'famille').selectOption('transistors-regulateurs');
  await filtre(p, 'manque').check();
  for (const valeur of ['BC337-40', 'IRF4905', 'LD1117V33']) await complet(valeur);
  assert.deepEqual(await noms(p), []);
  assert.equal((await p.locator(LIGNES).textContent()).trim(), 'Aucun composant ne correspond.');
});

test('chaque repère du tableau mène à la fiche de la pièce, pour une carte choisie qui la pose', async (t) => {
  const p = await ouvrir(t);
  const liens = async () => p.locator(`${LIGNES} .comp-tol a`).evaluateAll((as) => as.map((a) => ({ texte: a.textContent, href: a.getAttribute('href'), nom: a.getAttribute('aria-label') })));
  const tous = await liens();
  assert.ok(tous.length > 80, `${tous.length} liens`);
  for (const l of tous) assert.match(l.href, new RegExp(`^/piece/(msp1|n3pp|ffp5cs-230v|ffp5cs-12v)/${l.texte}/$`), `${l.texte} → ${l.href}`);
  // Tous les repères écrits dans la colonne sont des liens (rien d'autre que « à », des virgules, les cartes et le nombre).
  const horsLien = await p.locator(`${LIGNES} .comp-tol .comp-refs`).evaluateAll((spans) => spans.map((s) => [...s.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')));
  for (const texte of horsLien) assert.doesNotMatch(texte, /[A-Z]+\d/, `repère sans lien : « ${texte} »`);
  // Chaque adresse existe.
  for (const href of new Set(tous.map((l) => l.href))) {
    const r = await p.request.get(base + href);
    assert.equal(r.status(), 200, href);
  }
  // R39 : la fiche de la bonne carte pour chaque groupe.
  const r39 = tous.filter((l) => l.texte === 'R39');
  assert.deepEqual(r39.map((l) => l.href).sort(), ['/piece/ffp5cs-12v/R39/', '/piece/msp1/R39/']);
  assert.ok(r39.some((l) => l.nom === 'Fiche de R39 (ffp5cs 12 V)'));
  // Une seule carte choisie : tous les liens mènent à ses fiches.
  await p.locator('[data-action="aucune"]').click();
  await carte(p, 'ffp5cs-230v').fill('1');
  const seuls = await liens();
  assert.ok(seuls.length > 30);
  for (const l of seuls) assert.ok(l.href.startsWith('/piece/ffp5cs-230v/'), l.href);
  // Le lien ouvre bien la fiche.
  await ligne(p, '220 Ω').locator('.comp-tol a').first().click();
  await p.waitForURL(/\/piece\/ffp5cs-230v\/R\d+\/$/);
  assert.match(await p.locator('h1').textContent(), /^R\d+/);
});

test('une pièce sans fiche reste un repère sans lien ; la page mène à l\'index des fiches', async (t) => {
  const ctx = await navigateur.newContext({ viewport: ORDINATEUR });
  t.after(() => ctx.close());
  const p = await ctx.newPage();
  // Données modifiées au vol : R20 et R21 n'ont plus de fiche sur msp1.
  await p.route('**/composants/', async (route) => {
    const html = readFileSync(join(SITE, 'composants/index.html'), 'utf8');
    assert.ok(html.includes('"nom":"msp1","sansFiche":[]'));
    await route.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': CSP }, body: html.replace('"nom":"msp1","sansFiche":[]', '"nom":"msp1","sansFiche":["R20","R21"]') });
  });
  await p.goto(`${base}/composants/`);
  await p.locator(LIGNES).first().waitFor();
  // msp1 pose R20 et R21 sans fiche : le lien va à la carte suivante qui les pose.
  assert.deepEqual(await ligne(p, '220 Ω').locator('.comp-tol a').evaluateAll((as) => as.map((a) => a.getAttribute('href'))), ['/piece/ffp5cs-230v/R20/', '/piece/ffp5cs-230v/R21/']);
  // msp1 seule : plus aucune fiche pour eux, donc du texte simple.
  await p.locator('[data-action="aucune"]').click();
  await carte(p, 'msp1').fill('1');
  assert.equal(await ligne(p, '220 Ω').locator('.comp-tol a').count(), 0);
  assert.match(await ligne(p, '220 Ω').locator('.comp-tol').textContent(), /R20, R21$/);
  assert.ok((await ligne(p, '10 kΩ').locator('.comp-tol a').count()) > 0, 'les autres pièces gardent leur lien');
  // Lien vers l'index des fiches, hors du message « sans JavaScript ».
  const index = p.locator('#contenu > p a[href="/piece/"]');
  assert.equal(await index.count(), 1);
  await index.click();
  await p.waitForURL(/\/piece\/$/);
  assert.equal((await p.locator('h1').textContent()).trim(), 'Fiches pièces');
});

test('impression : ni bouton ni filtre, le tableau reste un tableau et les filtres en cours sont écrits', async (t) => {
  const p = await ouvrir(t, { width: 680, height: 960 }); // largeur utile d'une page A4
  await filtre(p, 'classe').selectOption('precis');
  await p.emulateMedia({ media: 'print' });
  const visibles = (sel) => p.locator(sel).evaluateAll((els) => els.filter((el) => el.getClientRects().length > 0).length);
  assert.equal(await visibles('#contenu button'), 0, 'aucun bouton imprimé');
  assert.equal(await visibles('#contenu select, #contenu input[type="search"], #contenu input[type="checkbox"]'), 0, 'aucun filtre imprimé');
  assert.equal(await visibles('[data-carte]'), 4, 'le nombre de cartes reste imprimé');
  assert.equal(await p.locator('.comp-table').evaluate((el) => getComputedStyle(el).display), 'table', 'pas de cartes sur papier');
  assert.equal(await p.locator('#comp-filtres-actifs').evaluate((el) => (el.getClientRects().length ? el.textContent : '')), 'Filtres : précis seulement.');
  const mesure = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, ecran: innerWidth }));
  assert.ok(mesure.page <= mesure.ecran, `page imprimée de ${mesure.page} px pour ${mesure.ecran} px`);
  // À l'écran, la ligne des filtres ne s'affiche pas (les listes la disent déjà).
  await p.emulateMedia({ media: 'screen' });
  assert.equal(await visibles('#comp-filtres-actifs'), 0);
  assert.ok((await visibles('#contenu button')) >= 4);
});

test('cibles tactiles : champs, listes et case à 44 px de haut au moins', async (t) => {
  const p = await ouvrir(t, TELEPHONE);
  const hauteurs = await p.locator('[data-carte], .comp-outils select, .comp-outils input[type="search"], .comp-case, #comp-corps input[type="number"], #comp-corps summary, #contenu .btn').evaluateAll((els) => els.filter((el) => el.getClientRects().length).map((el) => [el.getAttribute('aria-label') || el.dataset.filtre || el.textContent.trim().slice(0, 30), Math.round(el.getBoundingClientRect().height)]));
  assert.ok(hauteurs.length > 50);
  for (const [nom, h] of hauteurs) assert.ok(h >= 44, `${nom} : ${h} px`);
});
