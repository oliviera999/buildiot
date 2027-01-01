// Vues des cavaliers (/cavaliers/) : le calcul (lib/cavaliers.mjs), sans navigateur, puis les pages
// dans un vrai navigateur, sous la CSP réelle de deploy/.htaccess.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { charger } from '../lib/modele.mjs';
import { cavaliers, cavaliersDuProfil, lireSources, lirePosition, contourCarte, GROSSISSEMENT } from '../lib/cavaliers.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];

// ---------- Le calcul, sans navigateur ----------

const modele = charger();
const lues = lireSources(PROFILS);
const donnees = cavaliers(modele, lues);
const profil = (id) => donnees.profils.find((p) => p.id === id);
const cav = (id, ref) => profil(id).cavaliers.find((c) => c.ref === ref);

test('lirePosition : paire de broches, « sans cavalier », « fermé » sur 2 broches', () => {
  assert.deepEqual(lirePosition('**parqué en 2-3**'), { paire: '2-3', sans: false });
  assert.deepEqual(lirePosition('1-2 (18 k)'), { paire: '1-2', sans: false });
  assert.deepEqual(lirePosition('**sans cavalier**'), { paire: null, sans: true });
  assert.deepEqual(lirePosition('**aucun cavalier**'), { paire: null, sans: true });
  assert.deepEqual(lirePosition('fermé', 2), { paire: '1-2', sans: false });
  assert.deepEqual(lirePosition('fermé', 3), { paire: null, sans: false });
  assert.deepEqual(lirePosition('**à décider après une mesure du bloc**', 2), { paire: null, sans: false });
  assert.deepEqual(lirePosition("**dépend de la mesure du bloc** : sans cavalier tant que Oliv n'a pas mesuré", 2), { paire: null, sans: true });
});

test('msp1 : JP1 en 2-3, JP22 sans capuchon, textes repris du guide', () => {
  const jp1 = cav('msp1', 'JP1');
  assert.equal(jp1.donnee, '2-3');
  assert.equal(jp1.etat, 'pose');
  assert.equal(jp1.broches, 3);
  assert.equal(jp1.position, '**parqué en 2-3**');
  assert.equal(jp1.pourquoi, 'le rail capteurs est coupé pendant le sommeil');
  assert.equal(jp1.alim, true);
  const jp22 = cav('msp1', 'JP22');
  assert.equal(jp22.donnee, null);
  assert.equal(jp22.etat, 'libre');
  assert.equal(jp22.broches, 2);
  assert.equal(jp22.position, '**sans cavalier**');
  assert.match(jp22.pourquoi, /\[simulé\]/, "l'étiquette de preuve du guide est gardée");
  assert.equal(jp22.alim, true);
  assert.equal(jp22.plan.capuchon, null);
  // Une ligne du guide qui groupe plusieurs cavaliers : le texte de l'étape 8, au singulier.
  assert.equal(cav('msp1', 'JP16').position, 'fermé (1-2)');
  assert.deepEqual(cav('msp1', 'JP16').groupe, ['JP17', 'JP18', 'JP19']);
  assert.equal(profil('msp1').nbCapuchons, 7);
  assert.equal(profil('msp1').nbEmbases, 12);
  assert.deepEqual(profil('msp1').absents, ['JP2', 'JP3', 'JP4', 'JP5', 'JP6', 'JP7', 'JP8', 'JP9', 'JP10', 'JP11']);
});

test('chaque profil : les capuchons du plan sont ceux des données, sur les bonnes broches', () => {
  for (const id of PROFILS) {
    const p = profil(id);
    const poses = lues[id].etapes.etapes.find((e) => e.cavaliers).cavaliers;
    assert.deepEqual(p.cavaliers.filter((c) => c.etat === 'pose').map((c) => c.ref).sort(), Object.keys(poses).sort(), id);
    const embases = lues[id].etapes.pieces.filter((x) => /^JP\d+$/.test(x.ref)).map((x) => x.ref);
    assert.deepEqual(p.cavaliers.map((c) => c.ref).sort(), embases.sort(), `${id} : une ligne par embase posée`);
    for (const c of p.cavaliers) {
      assert.ok(c.plan, `${id} ${c.ref} : placé sur le plan`);
      assert.equal(c.plan.broches.length, c.broches, `${id} ${c.ref} : toutes ses broches sont dessinées`);
      assert.deepEqual(c.plan.broches.filter((b) => b.prise).map((b) => b.n).join('-'), c.donnee || '', `${id} ${c.ref}`);
      assert.ok(c.plan.cible.l >= 11.5, `${id} ${c.ref} : zone à toucher d'au moins 11,5 mm de carte (44 px sur téléphone)`);
      assert.ok(c.position, `${id} ${c.ref} : texte de position du guide`);
      assert.ok(c.role, `${id} ${c.ref} : rôle du guide`);
    }
    assert.deepEqual(p.ecarts, [], `${id} : guide et données concordent`);
  }
});

test('broche 1 : origine de la pièce dans le modèle 3D (JP1 debout, broche 1 en haut ; JP12 couché, broche 1 à gauche)', () => {
  const jp1 = cav('msp1', 'JP1').plan;
  assert.equal(jp1.debout, true);
  assert.ok(jp1.broches[0].y < jp1.broches[2].y, 'JP1 : la broche 1 est au-dessus de la broche 3');
  assert.ok(jp1.un.y < jp1.sym.y, 'JP1 : le repère « 1 » est au-dessus de l’embase');
  // JP1 en 2-3 sur msp1 : le capuchon couvre le bas ; en 1-2 sur ffp5cs : il couvre le haut.
  assert.ok(jp1.capuchon.y > jp1.broches[0].y);
  const jp1ffp = cav('ffp5cs-12v', 'JP1').plan;
  assert.ok(jp1ffp.capuchon.y + jp1ffp.capuchon.h < jp1ffp.broches[2].y);
  const jp12 = cav('msp1', 'JP12').plan;
  assert.equal(jp12.debout, false);
  assert.ok(jp12.broches[0].x < jp12.broches[2].x, 'JP12 : la broche 1 est à gauche');
  // Pas entre deux broches : 2,54 mm, grossi comme le reste du symbole.
  assert.ok(Math.abs(jp12.broches[1].x - jp12.broches[0].x - 2.54 * GROSSISSEMENT) < 0.02);
});

test('ffp5cs 230 V : JP22 « à décider » garde le texte du guide et renvoie à sa partie', () => {
  const jp22 = cav('ffp5cs-230v', 'JP22');
  assert.equal(jp22.etat, 'a-decider');
  assert.equal(jp22.donnee, null);
  assert.equal(jp22.position, '**à décider après une mesure du bloc**');
  assert.match(jp22.complement, /sans cavalier tant que/);
  assert.equal(jp22.renvoi, 'La source et JP22');
  assert.equal(jp22.pourquoi, '');
  assert.match(profil('ffp5cs-230v').guide.notes, /JP7 \(chauffage\) et JP10 \(AUX2\) n'ont jamais de cavalier en position 1-2/);
});

test('contour de la carte lu dans le modèle 3D ; sans modèle, le plan reste possible', () => {
  const c = contourCarte(lues.msp1.glb);
  assert.ok(Math.abs((c.max[0] - c.min[0]) * 1000 - 278) < 0.1, 'carte de 278 mm de long');
  assert.ok(Math.abs((c.max[2] - c.min[2]) * 1000 - 91) < 0.1, 'carte de 91 mm de large');
  const p = modele.profils.find((x) => x.id === 'msp1');
  const sans = cavaliersDuProfil(p, lues.msp1.etapes, lues.msp1.boites, null);
  assert.equal(sans.carte.exact, false);
  assert.equal(sans.cavaliers.length, 12);
  const jp1 = sans.cavaliers.find((x) => x.ref === 'JP1');
  assert.deepEqual(jp1.plan.broches, [], 'sans modèle 3D, la broche 1 est inconnue : aucune broche dessinée');
  assert.ok(jp1.plan.capuchon, 'le capuchon reste dessiné (embase pleine)');
  assert.equal(jp1.plan.texte, 'JP1 2-3');
});

test('un écart entre le guide et les données est nommé', () => {
  const p = modele.profils.find((x) => x.id === 'msp1');
  const fausses = structuredClone(lues.msp1.etapes);
  const e8 = fausses.etapes.find((e) => e.cavaliers);
  e8.cavaliers.JP1 = '1-2'; // le guide dit « parqué en 2-3 »
  delete e8.cavaliers.JP21; // le guide dit « fermé (1-2) »
  e8.cavaliers.JP22 = '1-2'; // le guide dit « sans cavalier »
  const r = cavaliersDuProfil(p, fausses, lues.msp1.boites, lues.msp1.glb);
  const de = (ref) => r.ecarts.filter((x) => x.ref === ref).map((x) => x.code);
  assert.ok(de('JP1').includes('position-differente'));
  assert.ok(de('JP21').includes('position-differente'));
  assert.ok(de('JP22').includes('position-differente'));
  assert.deepEqual(de('JP12'), []);
});

// ---------- Les pages, dans un vrai navigateur ----------

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.json': 'application/json' };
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
  navigateur = await chromium.launch();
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
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur console (CSP comprise)');
    await ctx.close();
  });
  return p;
}
const sansDebordement = async (p, quoi) => {
  const [large, vue] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(large <= vue, `${quoi} : la page ne déborde pas de côté (${large} px pour ${vue} px)`);
};
const dansLaVue = (p, selecteur) =>
  p.locator(selecteur).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  });

test('/cavaliers/ : les quatre profils et le rappel du guide commun', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/cavaliers/`);
  for (const id of PROFILS) {
    const tuile = p.locator(`a.tuile[href="/cavaliers/${id}/"]`);
    assert.equal(await tuile.count(), 1, id);
    assert.match(await tuile.innerText(), new RegExp(`${profil(id).nbCapuchons} capuchons à poser, sur ${profil(id).nbEmbases} embases`), id);
  }
  assert.match(await p.locator('.cav-rappel').innerText(), /«\ssans cavalier\s» est une position comme une autre/);
  // Vue d'ensemble : une ligne par cavalier, une colonne par carte, chaque case mène à la ligne du cavalier.
  const caseDe = (ref, id) => p.locator('.cav-table-ensemble tbody tr', { has: p.locator('th', { hasText: new RegExp(`^${ref}$`) }) }).locator('td').nth(PROFILS.indexOf(id));
  assert.match(await caseDe('JP1', 'msp1').innerText(), /^2-3/);
  assert.match(await caseDe('JP1', 'ffp5cs-12v').innerText(), /^1-2/);
  assert.match(await caseDe('JP22', 'msp1').innerText(), /^sans/);
  assert.match(await caseDe('JP22', 'ffp5cs-230v').innerText(), /^\?/);
  assert.equal(await caseDe('JP5', 'msp1').locator('a').count(), 0, 'pas d’embase JP5 sur msp1 : pas de lien (ni lien de glossaire caché)');
  assert.equal(await caseDe('JP12', 'n3pp').locator('a').getAttribute('href'), '/cavaliers/n3pp/#cav-JP12');
  for (const id of PROFILS) {
    for (const c of profil(id).cavaliers) {
      const attendu = c.etat === 'pose' ? c.donnee : c.etat === 'libre' ? 'sans' : '?';
      assert.ok((await caseDe(c.ref, id).innerText()).startsWith(attendu), `${id} ${c.ref} : ${attendu} dans la vue d'ensemble`);
    }
  }
  await sansDebordement(p, '/cavaliers/');
  await caseDe('JP19', 'msp1').locator('a').click();
  await p.waitForURL(/\/cavaliers\/msp1\/#cav-JP19$/);
  assert.ok(await p.locator('#cav-JP19').evaluate((el) => el.matches(':target')));
});

test('chaque profil, sur téléphone : pas d’erreur, pas de débordement, autant de cavaliers sur le plan que de lignes', async (t) => {
  const p = await page(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/cavaliers/${id}/`);
    await p.waitForLoadState('networkidle');
    const attendu = profil(id).nbEmbases;
    assert.equal(await p.locator('.cav-svg a.cav-jp').count(), attendu, `${id} : cavaliers sur le plan`);
    assert.equal(await p.locator('.cav-table tbody tr').count(), attendu, `${id} : lignes du tableau`);
    assert.equal(await p.locator('.cav-svg a.cav-jp .cav-capuchon').count(), profil(id).nbCapuchons, `${id} : capuchons dessinés`);
    await sansDebordement(p, id);
    // Le glossaire pose ses liens dans le texte, jamais dans le plan ; les étiquettes du plan restent entières.
    assert.equal(await p.locator('.cav-svg a.gl').count(), 0, `${id} : aucun lien de glossaire dans le plan`);
    assert.equal(await p.locator('.sr a.gl').count(), 0, `${id} : aucun lien de glossaire dans un texte caché`);
    for (const c of profil(id).cavaliers) {
      assert.equal((await p.locator(`#plan-${c.ref} .cav-nom`).textContent()).trim(), c.plan.texte, `${id} ${c.ref} : étiquette du plan`);
      const ligne = await p.locator(`#cav-${c.ref}`).innerText();
      if (c.donnee) assert.ok(ligne.includes(c.donnee), `${id} ${c.ref} : la ligne écrit ${c.donnee}`);
      if (c.etat === 'libre') assert.match(ligne, /sans cavalier/, `${id} ${c.ref} : la ligne écrit « sans cavalier »`);
      assert.equal(await p.locator(`#cav-${c.ref} .fiche-alim`).count(), c.alim ? 1 : 0, `${id} ${c.ref} : étiquette d'alimentation`);
      assert.equal(await p.locator(`#cav-${c.ref} a[href="/piece/${id}/${c.ref}/"]`).count(), 1, `${id} ${c.ref} : lien vers sa fiche`);
    }
    // Les étiquettes de preuve du guide sont gardées.
    if (profil(id).cavaliers.some((c) => /\[simulé\]/.test(c.pourquoi))) assert.ok(await p.locator('.cav-table .preuve').count(), `${id} : étiquette [simulé] gardée`);
    assert.match(await p.locator('.cav-tableau-bloc').innerText(), /Une barrette sans capuchon est une position valide, pas un oubli\./, id);
    assert.match(await p.locator('.cav-absents').first().innerText(), new RegExp(profil(id).absents.join(', ')), `${id} : emplacements sans embase`);
    assert.equal(await p.locator('.cav-images img').count(), 2, `${id} : deux images de la carte`);
    assert.ok((await p.locator('.cav-images img').first().getAttribute('alt')).length > 60, `${id} : texte alternatif utile`);
  }
});

test('téléphone : chaque cavalier du plan est une cible d’au moins 44 px, sans chevauchement', async (t) => {
  const p = await page(t);
  for (const id of PROFILS) {
    await p.goto(`${base}/cavaliers/${id}/`);
    const cibles = await p.locator('.cav-svg .cav-cible').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height }; }));
    for (const c of cibles) assert.ok(c.l >= 44 && c.h >= 44, `${id} : cible de ${c.l.toFixed(1)} × ${c.h.toFixed(1)} px`);
    for (let i = 0; i < cibles.length; i++) {
      for (let j = i + 1; j < cibles.length; j++) {
        const [a, b] = [cibles[i], cibles[j]];
        assert.ok(a.x + a.l <= b.x + 0.5 || b.x + b.l <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `${id} : deux cibles se chevauchent`);
      }
    }
  }
});

test('toucher un cavalier du plan mène à sa ligne, mise en évidence ; « Voir sur le plan » y ramène', async (t) => {
  const p = await page(t, { hasTouch: true });
  await p.goto(`${base}/cavaliers/msp1/`);
  await p.locator('#plan-JP19').tap(); // hors de l'écran au départ : le plan défile de côté
  await p.waitForURL(/#cav-JP19$/);
  assert.ok(await dansLaVue(p, '#cav-JP19'), 'la ligne de JP19 est à l’écran');
  assert.ok(await p.locator('#cav-JP19').evaluate((el) => el.matches(':target') && getComputedStyle(el).outlineStyle === 'solid'), 'la ligne est mise en évidence');
  assert.ok(!(await p.locator('#cav-JP1').evaluate((el) => el.matches(':target'))));
  await p.locator('#cav-JP19 a[href="#plan-JP19"]').tap();
  await p.waitForURL(/#plan-JP19$/);
  assert.ok(await dansLaVue(p, '#plan-JP19 .cav-embase'), 'JP19 est à l’écran sur le plan');
  assert.ok((await p.locator('.cav-plan').evaluate((el) => el.scrollLeft)) > 100, 'le plan a défilé jusqu’à JP19');
});

test('clavier : un cavalier du plan prend le focus et Entrée mène à sa ligne', async (t) => {
  const p = await page(t, { viewport: { width: 1280, height: 800 } });
  await p.goto(`${base}/cavaliers/ffp5cs-12v/`);
  await p.locator('#plan-JP12').focus();
  assert.equal(await p.evaluate(() => document.activeElement.id), 'plan-JP12');
  assert.match(await p.locator('#plan-JP12').getAttribute('aria-label'), /^JP12 : capuchon en 1-2\./);
  await p.keyboard.press('Enter');
  await p.waitForURL(/#cav-JP12$/);
  assert.ok(await dansLaVue(p, '#cav-JP12'));
  // Sur grand écran, le plan tient en entier : rien à faire défiler.
  const [large, vue] = await p.locator('.cav-plan').evaluate((el) => [el.scrollWidth, el.clientWidth]);
  assert.ok(large <= vue + 1, `le plan tient dans la page (${large} px pour ${vue} px)`);
  await sansDebordement(p, 'ffp5cs-12v à 1280 px');
});

test('ffp5cs 230 V : JP22 « à décider » est dessiné à part, avec le texte du guide et le renvoi', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/cavaliers/ffp5cs-230v/`);
  assert.equal(await p.locator('#plan-JP22 .cav-embase-a-decider').count(), 1);
  assert.equal(await p.locator('#plan-JP22 .cav-capuchon').count(), 0);
  const ligne = await p.locator('#cav-JP22').innerText();
  assert.match(ligne, /à décider après une mesure du bloc/);
  assert.match(ligne, /sans cavalier tant que Oliv n'a pas mesuré/);
  assert.equal(await p.locator('#cav-JP22 a[href^="/guide/ffp5cs-230v/#ouverture"]').count(), 1, 'renvoi vers l’ouverture du guide');
  assert.match(await p.locator('.cav-legende').innerText(), /à décider/);
});

test('la règle USB de JP22 est celle du guide commun, mot pour mot', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/cavaliers/n3pp/`);
  const propre = (s) => s.replace(/\s+/g, ' ').trim();
  const regle = 'Le câble USB du DevKit ne se branche pas en même temps que la source quand JP22 est posé. simulé Dans ce cas, les deux sources se retrouvent reliées à travers la seule diode du DevKit. Quand JP22 est ôté et la source à 5,2 V, l’USB est permis en même temps. Le guide de ton profil dit lequel des deux cas s’applique.';
  const commun = readFileSync(join(RACINE, 'data/guides/commun.md'), 'utf8');
  assert.ok(commun.includes(regle.replace(' simulé ', ' [simulé] ').replace(/’/g, "'")), 'le test cite bien le guide commun');
  assert.ok(propre(await p.locator('.fiche-avertissement').innerText()).replace(/'/g, '’').includes(regle), 'règle reprise telle quelle');
});

test('sans JavaScript : plan, tableau et liens restent là', async (t) => {
  const p = await page(t, { javaScriptEnabled: false });
  await p.goto(`${base}/cavaliers/n3pp/`);
  assert.equal(await p.locator('.cav-svg a.cav-jp').count(), profil('n3pp').nbEmbases);
  assert.ok(await p.locator('#cav-JP22').isVisible());
  assert.ok(await p.locator('[data-imprimer]').isHidden(), 'le bouton Imprimer, qui a besoin du script, reste caché');
  await p.locator('#plan-JP22').click();
  await p.waitForURL(/#cav-JP22$/);
  assert.ok(await p.locator('#cav-JP22').isVisible());
});

test('avec JavaScript : le bouton « Imprimer cette page » apparaît', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/cavaliers/n3pp/`);
  assert.ok(await p.locator('[data-imprimer] button').isVisible());
});

test('impression : le plan et le tableau groupé, sur une seule page A4', async (t) => {
  const p = await page(t, { viewport: { width: 1280, height: 800 } });
  for (const id of PROFILS) {
    await p.goto(`${base}/cavaliers/${id}/`);
    await p.emulateMedia({ media: 'print' });
    assert.ok(await p.locator('.cav-svg').isVisible(), `${id} : plan imprimé`);
    assert.ok(await p.locator('.cav-table-papier').isVisible(), `${id} : tableau imprimé`);
    assert.ok(await p.locator('.cav-table').isHidden(), `${id} : le tableau d'écran n'est pas imprimé deux fois`);
    assert.ok(await p.locator('.cav-images').isHidden());
    const papier = await p.locator('.cav-papier').innerText();
    for (const c of profil(id).cavaliers) if (c.donnee) assert.ok(papier.includes(c.donnee), `${id} : ${c.donnee} imprimé`);
    assert.match(papier, /Une barrette sans capuchon est une position valide, pas un oubli\./, id);
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    assert.equal(pages, 1, `${id} : une seule page`);
    await p.emulateMedia({ media: null });
  }
});
