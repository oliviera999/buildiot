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

const donneesDe = async (p, adresse, id) => {
  await p.goto(`${base}${adresse}`);
  return JSON.parse(await p.locator(`#${id}`).textContent());
};

test('mode Souder : valeurs lisibles, clés des lots inchangées, emplacements vides par étape', async (t) => {
  const p = await page(t);
  const d = await donneesDe(p, '/souder/msp1/?carte=7', 'donnees-souder');
  assert.equal(d.pieces.R24.v, '4,7 kΩ');
  assert.equal(d.pieces.C1.v, '1000 µF / 16 V');
  assert.equal(d.pieces.D5.v, '1N5822', 'les autres familles gardent leur libellé');
  const lots = d.etapes.flatMap((e) => e.lots);
  const lot = lots.find((l) => l.cle === '2:100n:C_Disc_D5.0mm_W2.5mm_P5.00mm');
  assert.ok(lot, 'la clé du lot garde la notation des données (avancement déjà enregistré)');
  assert.equal(lot.valeur, '100 nF');
  for (const l of lots) assert.doesNotMatch(l.valeur, /^\d+(\.\d+)?(k|[nu](\/\d+V)?)?$/, `lot ${l.cle} : valeur lisible`);
  // Emplacements laissés vides sur msp1, posés à cette étape sur un autre profil.
  const vides = Object.fromEntries(d.etapes.map((e) => [e.n, e.vides]));
  assert.ok(vides[1].includes('D8') && vides[1].includes('D9'), 'étape 1 : D8 et D9');
  assert.deepEqual(vides[4], ['LED5'], 'étape 4 : LED5');
  assert.deepEqual(vides[7], ['C5'], 'étape 7 : C5');
  assert.deepEqual(vides[8], [], 'étape 8 : rien');
  for (const e of d.etapes) for (const r of e.vides) assert.equal(d.pieces[r], undefined, `${r} n'est pas posée sur msp1`);
  // La liste de départ (rendue sans JavaScript) montre la même valeur lisible.
  assert.match(await p.locator('.depart-etape').first().innerText(), /4,7 kΩ/);
});

for (const profil of PROFILS) {
  test(`${profil} : Souder et Explorer disent la même chose de chaque pièce`, async (t) => {
    const p = await page(t);
    const s = await donneesDe(p, `/souder/${profil}/?carte=7`, 'donnees-souder');
    const e = await donneesDe(p, `/explorer/${profil}/`, 'donnees-explorer');
    assert.deepEqual(Object.keys(e.pieces).sort(), Object.keys(s.pieces).sort());
    for (const r of Object.keys(s.pieces)) {
      for (const champ of ['v', 'r', 'a', 'f', 't', 'al']) assert.deepEqual(e.pieces[r][champ], s.pieces[r][champ], `${r}.${champ}`);
      assert.equal(e.pieces[r].f, `/piece/${profil}/${r}/`, `${r} : adresse de la fiche dans l'Explorer`);
    }
    assert.equal(e.nbAlim, Object.values(e.pieces).filter((x) => x.a).length);
  });
}

test('n3pp : J1, entrée possible, est une pièce d’alimentation dans l’Explorer comme dans sa fiche', async (t) => {
  const p = await page(t);
  const e = await donneesDe(p, '/explorer/n3pp/', 'donnees-explorer');
  assert.equal(e.pieces.J1.a, true);
  await p.goto(`${base}/piece/n3pp/J1/`);
  assert.match(await p.locator('.fiche-etiquettes').innerText(), /alimentation/);
});

test('mode Souder, contrôles : un appui sur le texte d’une case la coche (pas de lien dans le texte)', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/ffp5cs-230v/?carte=7`);
  const d = JSON.parse(await p.locator('#donnees-souder').textContent());
  for (const c of d.controles) for (const texte of c.cases) assert.doesNotMatch(texte, /<a\b/, `${c.id} : case sans lien`);
  assert.ok(d.controles.some((c) => /<a\b/.test(c.intro) || /<a\b/.test(c.propre)), 'les introductions gardent leurs liens de glossaire');
  await p.locator('.option input').first().check().catch(() => {});
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  const cases = p.locator('.controle:not(.bloque) .case-controle');
  const n = await cases.count();
  assert.ok(n >= 5, `des cases à cocher (${n})`);
  for (let i = 0; i < n; i++) {
    const c = cases.nth(i);
    const mots = c.locator('span').last();
    assert.equal(await mots.locator('a').count(), 0, 'aucun lien dans le texte de la case');
    // Appui sur le début du texte (souvent un mot du glossaire) : la case se coche.
    await mots.click({ position: { x: 12, y: 8 } });
    assert.equal(await c.locator('input').isChecked(), true, `case ${i + 1} cochée par un appui sur son texte`);
  }
  assert.equal(await p.locator('.gl-volet:visible, [role="dialog"]:visible').count(), 0, 'aucune définition ouverte');
});

test('fiche : valeur lisible dans le titre et « Voir aussi », étiquettes de preuve en pastille', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/piece/msp1/R24/`);
  const titre = await p.locator('.fiche-tete h1').innerText();
  assert.match(titre, /R24\s+4,7 kΩ/);
  assert.doesNotMatch(titre, /4\.7k|\[estimé\]/);
  assert.equal(await p.locator('.fiche-tete h1 .preuve').innerText(), 'estimé');
  assert.equal(await p.locator('.fiche-tolerance .preuve').innerText(), 'estimé');
  await p.locator('details.fiche-alt summary').click();
  assert.ok(await p.locator('details.fiche-alt .preuve').count(), 'alternatives : étiquette en pastille');
  assert.doesNotMatch(await p.locator('main').innerText(), /\[(estimé|calculé|simulé|mesuré|à vérifier)\]/);
  // « Voir aussi » : même écriture des valeurs.
  await p.goto(`${base}/piece/msp1/R43/`);
  const voir = await p.locator('.fiche-voir').innerText();
  assert.match(voir, /R50\s+1 kΩ/);
  assert.doesNotMatch(voir, /\b1k\b|100n\b/);
  // « à vérifier » : surligné, dans le titre comme dans l'encadré.
  assert.equal(await p.locator('.fiche-tete h1 mark.a-verifier').count(), 1);
  assert.equal(await p.locator('.fiche-tolerance mark.a-verifier').count(), 1);
  // Aucun lien dans le titre ni dans les liens de « Voir aussi » (pas de lien dans un lien).
  assert.equal(await p.locator('.fiche-tete h1 a, .fiche-voir a a').count(), 0);
});

test('fiche : une note de travail des données n’est pas affichée', async (t) => {
  const p = await page(t);
  for (const adresse of ['/piece/ffp5cs-12v/LED5/', '/piece/ffp5cs-230v/LED5/', '/piece/n3pp/J2/', '/piece/ffp5cs-230v/J2/']) {
    await p.goto(`${base}${adresse}`);
    await p.locator('details.fiche-plus-loin summary').click();
    const texte = await p.locator('main').innerText();
    assert.doesNotMatch(texte, /prompt|à trancher|à confirmer par les guides/i, adresse);
    assert.match(await p.locator('.fiche-donnees').innerText(), /^Empreinte \S+$/, `${adresse} : l'empreinte reste`);
  }
});

test('fiche d’un condensateur précis : légende sans « résistance » ; résistance précise : légende d’origine', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/piece/msp1/C2/`);
  const condensateur = await p.locator('.fiche-tol-legende').innerText();
  assert.doesNotMatch(condensateur, /résistance/);
  assert.doesNotMatch(condensateur, /\d/, 'phrase sans chiffre');
  assert.match(condensateur, /Respecte cette valeur/);
  await p.goto(`${base}/piece/msp1/R38/`);
  assert.match(await p.locator('.fiche-tol-legende').innerText(), /le rapport avec une autre résistance/);
  await p.goto(`${base}/piece/msp1/R24/`);
  assert.match(await p.locator('.fiche-tol-legende').innerText(), /Une valeur voisine/);
});

test('alternatives : la source n’est citée que pour une étiquette « estimé »', async (t) => {
  const p = await page(t);
  // Embase de cavalier : alternative « à vérifier » (connaissance générale), donc sans source citée.
  await p.goto(`${base}/piece/msp1/JP1/`);
  const embase = await p.locator('details.fiche-alt p').first().textContent();
  assert.match(embase, /barrette mâle sécable/);
  assert.doesNotMatch(embase, /COMMANDE|prix\.py/);
  await p.goto(`${base}/piece/msp1/D5/`);
  assert.match(await p.locator('details.fiche-alt p').first().textContent(), /d'après COMMANDE\.md et achats\/prix\.py de la carte/);
});

// Contraste de deux couleurs « rgb(r, g, b) » (WCAG 2).
const contraste = (a, b) => {
  const lum = (c) => {
    const [r, g, bl] = c.match(/\d+/g).slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [haut, bas] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
};

for (const profil of PROFILS) {
  test(`${profil} : liste des pièces sur téléphone (valeurs lisibles, rien ne déborde, étiquettes lisibles)`, async (t) => {
    const p = await page(t);
    for (const largeur of [390, 320]) {
      await p.setViewportSize({ width: largeur, height: 844 });
      await p.goto(`${base}/piece/${profil}/`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${largeur} px : pas de défilement horizontal`);
      // La tolérance ne se tasse plus dans une colonne d'un mot par ligne.
      const blocs = await p.locator('.fiches-tol').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return { l: r.width, h: r.height }; }));
      assert.ok(blocs.length > 20);
      for (const b of blocs) assert.ok(b.l >= 150 && b.h <= 70, `${largeur} px : bloc de tolérance ${Math.round(b.l)}×${Math.round(b.h)}`);
    }
    const valeurs = await p.locator('.fiches-valeur').allInnerTexts();
    for (const v of valeurs) assert.doesNotMatch(v, /^\d+(\.\d+)?(k|[nu](\/\d+V)?)?$/, `valeur « ${v} » lisible`);
    assert.ok(valeurs.includes('100 nF') && valeurs.some((v) => / kΩ$/.test(v)));
    assert.doesNotMatch(await p.locator('main').innerText(), /\[(estimé|calculé|simulé|mesuré|à vérifier)\]/);
    assert.ok(await p.locator('.fiches-liste .preuve').count() > 20, 'étiquettes en pastille');
    assert.equal(await p.locator('.fiches-liste a a').count(), 0, 'pas de lien dans un lien');
    // Étiquette « polarisée » : contraste AA (4,5) sur les quatre profils.
    const c = await p.locator('.etiquette.fiche-polarisee').first().evaluate((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor]; });
    assert.ok(contraste(c[0], c[1]) >= 4.5, `contraste de « polarisée » : ${contraste(c[0], c[1]).toFixed(2)}`);
    // Fil d'Ariane : des cibles d'au moins 44 px de haut, sur la liste comme sur une fiche.
    for (const adresse of [`/piece/${profil}/`, `/piece/${profil}/R57/`]) {
      await p.goto(`${base}${adresse}`);
      for (const h of await p.locator('.fiche-fil a').evaluateAll((e) => e.map((x) => x.getBoundingClientRect().height))) assert.ok(h >= 44, `${adresse} : lien du fil de ${h} px`);
    }
  });
}
