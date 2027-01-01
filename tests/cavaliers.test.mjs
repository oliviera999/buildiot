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
import { cavaliers, cavaliersDuProfil, lirePosition, contourCarte, GROSSISSEMENT } from '../lib/cavaliers.mjs';
import { sources } from '../src/_data/cavaliers.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];

// ---------- Le calcul, sans navigateur ----------

const modele = charger();
const lues = sources(PROFILS, RACINE);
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
