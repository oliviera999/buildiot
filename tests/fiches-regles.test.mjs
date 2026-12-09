// Règles des fiches pièces (lib/fiches.mjs), sans navigateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chiffresSansEtiquette, nominauxDeValeur, grandeurs, lireFiches, indexer, familleDe } from '../lib/fiches.mjs';

const fautes = (t, nominaux = [], de = () => []) => chiffresSansEtiquette(t, nominaux, de).map((f) => f.brut);

test('un chiffre électrique sans étiquette est signalé', () => {
  assert.deepEqual(fautes('Le pont laisse passer 21 µA en permanence.'), ['21 µA']);
  assert.deepEqual(fautes('Elle coûte 0,45 V.'), ['0,45 V']);
  assert.deepEqual(fautes('Le diviseur 100 k / 22 k.'), ['100 k', '22 k']);
});

test('une étiquette dans la même phrase suffit, pas dans la phrase voisine', () => {
  assert.deepEqual(fautes('Elle coûte 0,3 à 0,45 V [simulé].'), []);
  assert.deepEqual(fautes('Le seuil vaut 2,4 V [à vérifier sur la configuration].'), []);
  assert.deepEqual(fautes('Il en reste 2,10 V. [calculé]'), ['2,10 V']);
});

test('valeur nominale de la pièce, d’une pièce citée, tensions nommées', () => {
  assert.deepEqual(fautes('Une résistance de 10 kΩ.', nominauxDeValeur('10k', 'R23')), []);
  assert.deepEqual(fautes('Un 1000 µF prévu pour 16 V.', nominauxDeValeur('1000u/16V', 'C1')), []);
  const de = (r) => (r === 'R58' ? nominauxDeValeur('100k', 'R58') : []);
  assert.deepEqual(fautes('Avec R58 (100 kΩ) en bas.', [], de), []);
  assert.deepEqual(fautes('Avec une autre de 100 kΩ en bas.', [], de), ['100 kΩ']);
  assert.deepEqual(fautes('Le rail 5 V, le 3,3 V des capteurs, le bus 12 V, le 230 V, la consigne 5,2 V.'), []);
});

test('les noms de signaux ne sont pas des chiffres', () => {
  assert.deepEqual(fautes('Le signal `+3V3_SW` et le rail `+5V`.'), []);
  assert.deepEqual(grandeurs('+3V3').length, 0);
});

test('lecture des fiches : variantes, index par profil, champs inconnus signalés', () => {
  const d = mkdtempSync(join(tmpdir(), 'fiches-'));
  writeFileSync(
    join(d, 'essai.yml'),
    'R1:\n  - profils: [msp1, n3pp]\n    generique: |-\n      Court.\n    plus_loin: |-\n      Long.\n  - profils: [ffp5cs-12v]\n    generique: Autre.\n    plus_loin: Autre long.\n    couleur: rouge\n',
  );
  const { variantes, problemes } = lireFiches(d);
  assert.equal(variantes.length, 2);
  assert.equal(problemes.length, 1);
  assert.match(problemes[0], /champ inconnu « couleur »/);
  const index = indexer(variantes);
  assert.equal(index.get('n3pp/R1').generique, 'Court.');
  assert.equal(index.get('ffp5cs-12v/R1').plus_loin, 'Autre long.');
  assert.equal(index.has('ffp5cs-230v/R1'), false);
});

test('familles', () => {
  assert.equal(familleDe({ ref: 'JP22' }), 'borniers-cavaliers');
  assert.equal(familleDe({ ref: 'J1', empreinte: 'TerminalBlock_bornier-2_P5.08mm' }), 'borniers-cavaliers');
  assert.equal(familleDe({ ref: 'J13', empreinte: 'PinSocket_1x04_P2.54mm_Vertical' }), 'connecteurs');
  assert.equal(familleDe({ ref: 'LED5' }), 'diodes-led');
  assert.equal(familleDe({ ref: 'TP3' }), 'divers');
});

test('citations attribuées au guide : repérées pour être contrôlées mot pour mot', async () => {
  const { citationsDuGuide } = await import('../scripts/controles/fiches.mjs');
  const t = 'Le guide dit d’elle : « Elle ne retient pas un 12 V permanent. » Ailleurs, on parle « d’un module qui se branche ici ».';
  assert.deepEqual(citationsDuGuide(t), ['Elle ne retient pas un 12 V permanent.']);
});
