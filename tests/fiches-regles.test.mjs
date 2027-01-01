// Règles des fiches pièces (lib/fiches.mjs), sans navigateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chiffresSansEtiquette, nominauxDeValeur, grandeurs, lireFiches, indexer, familleDe, roleAffiche, videsParEtape, piecesAlim } from '../lib/fiches.mjs';
import { charger } from '../lib/modele.mjs';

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

test('rôle affiché : phrase du guide, sinon première phrase de la fiche, sinon rôle des données', () => {
  const fiche = { generique: 'A1 est la place du DevKit. Il se pose en dernier.' };
  assert.equal(roleAffiche({ role: 'Du guide', roleTechnique: 'Des données' }, fiche), 'Du guide');
  assert.equal(roleAffiche({ role: '', roleTechnique: 'Des données' }, fiche), 'A1 est la place du DevKit.');
  assert.equal(roleAffiche({ role: '', roleTechnique: 'Des données' }, undefined), 'Des données');
  assert.equal(roleAffiche({ role: '' }, { generique: '' }), '');
});

test('emplacements vides par étape : références non posées ici, posées à cette étape ailleurs', () => {
  const a = { id: 'a', nonPoses: ['R10', 'R2', 'X9', 'D1'], pieces: { R1: { etape: 1 } } };
  const b = { id: 'b', nonPoses: ['X9'], pieces: { R1: { etape: 1 }, R2: { etape: 1 }, R10: { etape: 1 }, D1: { etape: 3 } } };
  const v = videsParEtape([a, b]);
  assert.deepEqual(v.a, { 1: ['R2', 'R10'], 3: ['D1'] }, 'ordre naturel ; X9, posée nulle part, est absente');
  assert.deepEqual(v.b, {}, 'rien de vide sur b');
});

test('emplacements vides par étape, sur les données de la carte', () => {
  const { profils } = charger();
  const v = videsParEtape(profils);
  assert.ok(v.msp1[1].includes('D8') && v.msp1[1].includes('D9'), 'msp1, étape 1 : D8 et D9');
  assert.ok(v.msp1[4].includes('LED5'), 'msp1, étape 4 : LED5');
  assert.ok(v.msp1[7].includes('C5'), 'msp1, étape 7 : C5');
  for (const p of profils) {
    const places = Object.values(v[p.id]).flat();
    for (const r of places) {
      assert.ok(p.nonPoses.includes(r), `${p.id} ${r} : non posée sur ce profil`);
      assert.ok(!p.pieces[r], `${p.id} ${r} : pas dans les pièces posées`);
    }
    // Chaque référence non posée ici mais posée ailleurs est rangée dans une étape, une seule fois.
    const ailleurs = p.nonPoses.filter((r) => profils.some((q) => q.pieces[r]));
    assert.deepEqual([...places].sort(), [...ailleurs].sort(), `${p.id} : toutes les références posées ailleurs, une fois chacune`);
    for (const liste of Object.values(v[p.id])) {
      assert.deepEqual(liste, [...liste].sort((x, y) => x.localeCompare(y, 'fr', { numeric: true })), `${p.id} : ordre naturel`);
    }
  }
});

test('pièces d’alimentation possibles : J1 compte sur n3pp et ffp5cs 12 V (entrée au choix)', () => {
  const { profils } = charger();
  const de = (id) => piecesAlim(profils.find((p) => p.id === id));
  assert.ok(de('n3pp').has('J1') && de('n3pp').has('J2'));
  assert.ok(de('ffp5cs-12v').has('J1'));
  assert.ok(de('msp1').has('D5'));
});
