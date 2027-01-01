// Tolérances et alternatives (lib/tolerances.mjs), sans navigateur.
// Les tableaux ci-dessous figent les combinaisons réelles des données de la carte (valeur, classe, plage,
// condition, étiquette) et ce que le site en affiche : un changement de règle qui touche un texte se voit ici.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  plageTexte, conditionTexte, tolerance, alternatives, valeurLisible, bagues1pc, veutUnPourcent,
  ohmsDe, faradsDe, fmtOhms, fmtFarads, bornes, defautTolerance, lireAlternatives,
} from '../lib/tolerances.mjs';
import { charger } from '../lib/modele.mjs';

// ref, valeur, classe, plage, condition, étiquette → valeur lisible, tolérance, alternatives, bagues en 1 %
const RC = [
  ['C1', '1000u/16V', 'TOLÉRANT', '470–1000 µF', '≥ 16 V, Ø 10 mm max, pas 5 mm', '[estimé]', '1000 µF / 16 V', 'tolérant : 470–1000 µF [estimé]', '680 µF (bonne), 470 µF (limite) ; à respecter : ≥ 16 V, Ø 10 mm max, pas 5 mm [estimé]', ''],
  ['C2', '100u/16V', 'PRÉCIS', '100 µF', 'ne pas augmenter', '[simulé]', '100 µF / 16 V', 'précis : 100 µF, ne pas augmenter [simulé]', 'aucune valeur plus grande ; une valeur plus petite n\'est pas simulée [simulé]', ''],
  ['C3', '100n', 'TOLÉRANT', '47 nF–1 µF', '≥ 16 V, pas 5 mm', '[estimé]', '100 nF', 'tolérant : 47 nF–1 µF [estimé]', '68 nF (bonne), 150 nF (bonne), 47 nF (limite), 220 nF (correcte), 330 nF (correcte) ; à respecter : ≥ 16 V, pas 5 mm [estimé]', ''],
  ['C6', '100n', 'TOLÉRANT', '100–470 nF', '≥ 16 V, pas 5 mm', '[estimé]', '100 nF', 'tolérant : 100–470 nF [estimé]', '150 nF (bonne), 220 nF (correcte), 330 nF (correcte), 470 nF (limite) ; à respecter : ≥ 16 V, pas 5 mm [estimé]', ''],
  ['C11', '10u/25V', 'TOLÉRANT', '10–100 µF', '≥ 10 V, Ø 5 mm, pas 2,5 mm', '[estimé]', '10 µF / 25 V', 'tolérant : 10–100 µF [estimé]', '15 µF (bonne), 22 µF (correcte), 33 µF (correcte), 47 µF (correcte), 68 µF (correcte) ; à respecter : ≥ 10 V, Ø 5 mm, pas 2,5 mm [estimé]', ''],
  ['C12', '100u/16V', 'TOLÉRANT', '22–470 µF, ≥ 10 µF imposé', '≥ 10 V, Ø 6,3 mm, électrolytique ou tantale', '[estimé]', '100 µF / 16 V', 'tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]', '68 µF (bonne), 150 µF (bonne), 47 µF (correcte), 220 µF (correcte), 33 µF (correcte) ; à respecter : ≥ 10 µF imposé ; ≥ 10 V, Ø 6,3 mm, électrolytique ou tantale [estimé]', ''],
  ['C14', '220u/16V', 'TOLÉRANT', '100–470 µF', '≥ 16 V, Ø 8 mm, pas 3,5 mm', '[estimé]', '220 µF / 16 V', 'tolérant : 100–470 µF [estimé]', '150 µF (bonne), 330 µF (bonne), 470 µF (limite), 100 µF (limite) ; à respecter : ≥ 16 V, Ø 8 mm, pas 3,5 mm [estimé]', ''],
  ['R20', '220', 'TOLÉRANT', '100–470 Ω', '', '[estimé]', '220 Ω', 'tolérant : 100–470 Ω [estimé]', '180 Ω (bonne), 270 Ω (bonne), 150 Ω (correcte), 330 Ω (correcte), 390 Ω (correcte) [estimé]', ''],
  ['R23', '10k', 'TOLÉRANT', '4,7k–10k', '', '[estimé]', '10 kΩ', 'tolérant : 4,7–10 kΩ [estimé]', '8,2 kΩ (bonne), 6,8 kΩ (correcte), 5,6 kΩ (correcte), 4,7 kΩ (limite) [estimé]', ''],
  ['R24', '4.7k', 'TOLÉRANT', '2,2k–4,7k', '', '[estimé]', '4,7 kΩ', 'tolérant : 2,2–4,7 kΩ [estimé]', '3,9 kΩ (bonne), 3,3 kΩ (correcte), 2,7 kΩ (correcte), 2,2 kΩ (limite) [estimé]', ''],
  ['R25', '4.7k', 'TOLÉRANT', '2,2k–10k', 'ne pas descendre sous 2,2k', '[estimé]', '4,7 kΩ', 'tolérant : 2,2–10 kΩ, ne pas descendre sous 2,2 kΩ [estimé]', '5,6 kΩ (bonne), 3,9 kΩ (bonne), 3,3 kΩ (correcte), 6,8 kΩ (correcte), 2,7 kΩ (correcte) [estimé]', ''],
  ['R34', '1k', 'TOLÉRANT', '470 Ω–4,7k', '', '[estimé]', '1 kΩ', 'tolérant : 470 Ω–4,7 kΩ [estimé]', '1,2 kΩ (bonne), 820 Ω (bonne), 680 Ω (correcte), 1,5 kΩ (correcte), 560 Ω (correcte) [estimé]', ''],
  ['R35', '100k', 'TOLÉRANT', '47k–220k', '', '[estimé]', '100 kΩ', 'tolérant : 47–220 kΩ [estimé]', '120 kΩ (bonne), 82 kΩ (bonne), 68 kΩ (correcte), 150 kΩ (correcte), 56 kΩ (correcte) [estimé]', ''],
  ['R38', '100k', 'PRÉCIS', '100k ±1 % conseillé', '', '[calculé]', '100 kΩ', 'précis : 100 kΩ ±1 % conseillé [calculé]', 'aucune valeur voisine ; une résistance à 5 % marche aussi, avec une erreur plus grande (5 % au lieu de 1 %) [calculé]', 'marron-noir-noir-orange-marron'],
  ['R39', '18k', 'TOLÉRANT', 'toute valeur, hors circuit', 'JP12 en 2-3', '[calculé]', '18 kΩ', 'tolérant : toute valeur, hors circuit, quand JP12 est en 2-3 [calculé]', 'toute valeur convient, la pièce étant hors circuit [calculé]', ''],
  ['R43', '10k', 'PRÉCIS', '10k', '5 % suffit', '[à vérifier]', '10 kΩ', 'précis : 10 kΩ, 5 % suffit [à vérifier]', 'aucune valeur voisine ; une résistance à 5 % suffit [à vérifier]', ''],
  ['R48', '10k', 'TOLÉRANT', '4,7k–47k', '', '[estimé]', '10 kΩ', 'tolérant : 4,7–47 kΩ [estimé]', '12 kΩ (bonne), 8,2 kΩ (bonne), 6,8 kΩ (correcte), 15 kΩ (correcte), 5,6 kΩ (correcte) [estimé]', ''],
  ['R49', '1k', 'TOLÉRANT', '470 Ω–2,2k', '', '[estimé]', '1 kΩ', 'tolérant : 470 Ω–2,2 kΩ [estimé]', '1,2 kΩ (bonne), 820 Ω (bonne), 680 Ω (correcte), 1,5 kΩ (correcte), 560 Ω (correcte) [estimé]', ''],
  ['R57', '100k', 'TOLÉRANT', '47k–470k', '', '[estimé]', '100 kΩ', 'tolérant : 47–470 kΩ [estimé]', '120 kΩ (bonne), 82 kΩ (bonne), 68 kΩ (correcte), 150 kΩ (correcte), 56 kΩ (correcte) [estimé]', ''],
  ['R58', '100k', 'PRÉCIS', '100k ±1 % conseillé', 'JP12 en 2-3', '[calculé]', '100 kΩ', 'précis : 100 kΩ ±1 % conseillé, quand JP12 est en 2-3 [calculé]', 'aucune valeur voisine ; une résistance à 5 % marche aussi, avec une erreur plus grande (5 % au lieu de 1 %) [calculé]', 'marron-noir-noir-orange-marron'],
  ['R1', '470', 'TOLÉRANT', '330–560 Ω', 'jamais ≥ 1k', '[estimé]', '470 Ω', 'tolérant : 330–560 Ω, jamais ≥ 1 kΩ [estimé]', '560 Ω (bonne), 390 Ω (bonne), 330 Ω (limite) [estimé]', ''],
  ['R5', '10k', 'TOLÉRANT', '4,7k–22k', '', '[estimé]', '10 kΩ', 'tolérant : 4,7–22 kΩ [estimé]', '12 kΩ (bonne), 8,2 kΩ (bonne), 6,8 kΩ (correcte), 15 kΩ (correcte), 5,6 kΩ (correcte) [estimé]', ''],
  ['C2', '470u/16V', 'TOLÉRANT', '220–680 µF', '≥ 16 V, Ø 8 mm, pas 3,5 mm', '[estimé]', '470 µF / 16 V', 'tolérant : 220–680 µF [estimé]', '330 µF (bonne), 680 µF (bonne), 220 µF (limite) ; à respecter : ≥ 16 V, Ø 8 mm, pas 3,5 mm [estimé]', ''],
  ['R14', '1k', 'PRÉCIS', 'rapport R17-19 / R14-16 entre 1,2 et 2,0', '', '[calculé]', '1 kΩ', 'précis : rapport R17-19 / R14-16 entre 1,2 et 2,0 [calculé]', 'aucune valeur seule : change la paire entière, en gardant le rapport indiqué [calculé]', ''],
  ['R17', '2k', 'PRÉCIS', '2k (pas 2,2k)', '', '[calculé]', '2 kΩ', 'précis : 2 kΩ, pas 2,2 kΩ [calculé]', 'aucune valeur voisine : on garde la valeur posée [calculé]', ''],
  ['C5', '470u/25V', 'TOLÉRANT', '220–1000 µF, ≥ 25 V obligatoire', 'Ø 10 mm, pas 5 mm', '[estimé]', '470 µF / 25 V', 'tolérant : 220–1000 µF, ≥ 25 V obligatoire [estimé]', '330 µF (bonne), 680 µF (bonne), 1000 µF (limite), 220 µF (limite) ; à respecter : ≥ 25 V obligatoire ; Ø 10 mm, pas 5 mm [estimé]', ''],
  ['R39', '18k', 'PRÉCIS', '18k ±1 %', 'jamais plus que 18k', '[calculé]', '18 kΩ', 'précis : 18 kΩ ±1 %, jamais plus que 18 kΩ [calculé]', 'aucune valeur voisine : garde une résistance à 1 % [calculé]', 'marron-gris-noir-rouge-marron'],
  ['R58', '100k', 'TOLÉRANT', 'toute valeur, hors circuit', 'JP12 en 1-2', '[calculé]', '100 kΩ', 'tolérant : toute valeur, hors circuit, quand JP12 est en 1-2 [calculé]', 'toute valeur convient, la pièce étant hors circuit [calculé]', ''],
];
// ref, valeur → alternatives (« '' » : aucune)
const AUTRES = [
  ['A1', 'ESP32 DevKitC 38 broches', 'clone de DevKitC 38 broches (correcte : même brochage attendu ; en veille profonde, 9 à 15 mA selon les clones, mesurés sur des DevKit V1 30 broches [mesuré] : à remesurer sur le 38 broches) ; DevKit 30 broches (à éviter : autre brochage) [à vérifier]'],
  ['D5', '1N5822', 'SR360 ou SB340 (bonne : Schottky 3 A, même boîtier DO-201) ; 1N4007 (à éviter : chute de 0,8 V trop forte) ; 1N5819 (à éviter : 1 A seulement) — une Schottky 3 A 40 V convient ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['D11', 'BAT85', 'BAT42 (DO-35) (bonne : se pose sur les trous) ; BAT43W (SOD-123, CMS) (correcte : se pose sur les pastilles centrales de l\'empreinte) — le BAT85 traversant est épuisé chez le fournisseur du colis ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['D12', '1.5KE6.8A', 'P6KE6.8A (limite : en attente de décision : boîtier DO-15, pattes de 0,8 mm plus fines que les trous de la carte) — la 1.5KE6.8A est parfois en rupture : commander tôt ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['H1', 'M3', ''],
  ['J1', 'Bornier_5.08', 'bornier à vis KF301 (2 ou 3 plots) ou KF128 (4 plots) (correcte : annoncé au pas de 5,0 mm, il se monte sur les trous au pas de 5,08 mm ; sur 4 plots l\'écart cumulé atteint 0,24 mm : présente le bornier avant de souder) — d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['J13', 'Support OLED', 'barrette femelle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['J15', 'Header servo', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['J17', 'Header service', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['J20', 'Header alim', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['J21', 'Support I2C libre', 'barrette femelle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['JP1', 'Jumper BYPASS', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['JP12', 'Jumper profil', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['JP22', 'Jumper USB SEUL', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['Q7', 'IRF4905', 'IRF9540N (limite : résistance à l\'état passant plus élevée : plus de chute de tension) — pièce spéciale : pas de repli équivalent ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['Q8', 'BC337-40', 'autre BC337 (-16, -25) (bonne : brochage C-B-E identique) — tout BC337 convient ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['TP1', 'GND', ''],
  ['TP2', '+5V', ''],
  ['TP3', '+3V3_SW', ''],
  ['TP4', '+3V3', ''],
  ['U1', 'LD1117V33', 'LM1117T-3.3 (TO-220) (bonne : même brochage) — pas de version CMS (SOT-223) ; d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['J2', 'Jack 5.5/2.1', ''],
  ['JP5', 'Jumper ON/OFF', 'barrette mâle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['J14', 'Support I2C ext', 'barrette femelle sécable 2,54 mm coupée à la longueur (bonne) [à vérifier]'],
  ['LED5', 'verte', 'LED 5 mm d\'une autre couleur (correcte : luminosité différente avec la même résistance R13) [à vérifier]'],
  ['D8', '1.5KE18A', 'P6KE18A (limite : en attente de décision : boîtier DO-15, pattes plus fines que les trous de la carte ; le guide dit de ne pas la substituer) ; TVS 15 V (à éviter : ne remplace pas la 18 V) — d\'après COMMANDE.md et achats/prix.py de la carte [estimé]'],
  ['D9', '1N4744A', '1N4744 (sans A) (correcte : même zener 15 V 1 W, tolérance plus large) ; autre zener 15 V 1 W DO-41 (correcte) [à vérifier]'],
];
const piece = ([ref, valeur, classe, plage, plageCondition, plageTag]) => ({ ref, valeur, classe, plage, plageCondition, plageTag });

test('combinaisons réelles, résistances et condensateurs : valeur lisible, tolérance, alternatives, bagues', () => {
  for (const l of RC) {
    const p = piece(l);
    const [ref, valeur, , , , , lisible, tol, alt, b1] = l;
    assert.equal(valeurLisible(ref, valeur), lisible, `${ref} ${valeur} : valeur lisible`);
    assert.equal(tolerance(p).texte, tol, `${ref} ${valeur} : tolérance`);
    assert.equal(alternatives(p).texte, alt, `${ref} ${valeur} : alternatives`);
    assert.equal(/^R\d/.test(ref) && veutUnPourcent(p) ? bagues1pc(valeur) : '', b1, `${ref} ${valeur} : bagues en 1 %`);
    assert.equal(defautTolerance(p), '', `${ref} ${valeur} : forme des données`);
  }
});

test('combinaisons réelles, autres pièces : alternatives lues dans data/alternatives.yml', () => {
  for (const [ref, valeur, alt] of AUTRES) {
    const a = alternatives({ ref, valeur, classe: '' });
    assert.equal(a ? a.texte : '', alt, `${ref} ${valeur}`);
  }
});

test('alternatives des autres pièces : la source n’est citée que pour une étiquette [estimé]', () => {
  const avecSource = /COMMANDE\.md|prix\.py/;
  for (const [ref, valeur] of AUTRES) {
    const a = alternatives({ ref, valeur, classe: '' });
    if (!a) continue;
    assert.match(a.texte, /\[(estimé|à vérifier)\]$/, `${ref} : étiquette en fin de texte`);
    if (a.tag === '[estimé]') assert.match(a.texte, avecSource, `${ref} [estimé] : source citée`);
    else assert.doesNotMatch(a.texte, avecSource, `${ref} ${a.tag} : pas de fichier source`);
    assert.equal(a.precis, false);
  }
  // Le chiffre [mesuré] du DevKit garde son étiquette.
  assert.match(alternatives({ ref: 'A1', valeur: 'ESP32 DevKitC 38 broches' }).texte, /9 à 15 mA selon les clones, mesurés sur des DevKit V1 30 broches \[mesuré\]/);
});

test('data/alternatives.yml : forme contrôlée à la lecture', () => {
  const { pieces, debuts, problemes } = lireAlternatives();
  assert.deepEqual(problemes, []);
  assert.ok(pieces['1N5822'] && pieces.BAT85 && debuts['Jumper ']);
  const d = mkdtempSync(join(tmpdir(), 'alt-'));
  const f = join(d, 'alternatives.yml');
  writeFileSync(f, 'source_estime: du fichier\npieces:\n  X1:\n    etiquette: "[prouvé]"\n    liste:\n      - piece: X2\n        niveau: super\n  X3:\n    etiquette: "[estimé]"\n    couleur: rouge\n');
  const mauvais = lireAlternatives(f).problemes.join(' | ');
  assert.match(mauvais, /X1 : étiquette/);
  assert.match(mauvais, /X1 : niveau « super »/);
  assert.match(mauvais, /X3 : champ inconnu « couleur »/);
  assert.match(mauvais, /X3 : ni liste ni note/);
});

test('les données de la carte : aucune tolérance ni alternative cassée', () => {
  for (const p of charger().profils) {
    for (const x of Object.values(p.pieces)) {
      const ou = `${p.id} ${x.ref}`;
      assert.equal(defautTolerance(x), '', `${ou} : forme des données`);
      for (const t of [x.valeurLisible, x.tol?.texte, x.alt?.texte]) {
        if (t == null) continue;
        assert.doesNotMatch(t, /undefined|NaN|\[object|null/, `${ou} : « ${t} »`);
        assert.doesNotMatch(t, /^\s*(\[[^\]]*\])?\s*$/, `${ou} : texte vide ou réduit à une étiquette`);
      }
      if (x.alt) assert.ok(x.alt.liste.length || x.alt.note, `${ou} : alternatives sans liste ni note`);
      if (/^[RC]\d/.test(x.ref)) assert.ok(x.tol && x.alt, `${ou} : tolérance et alternatives présentes`);
    }
  }
});

test('ohms et farads : lecture des valeurs des données', () => {
  assert.equal(ohmsDe('470'), 470);
  assert.equal(ohmsDe('4.7k'), 4700);
  assert.equal(ohmsDe('4,7k'), 4700);
  assert.equal(ohmsDe('1M'), 1e6);
  assert.equal(ohmsDe('4k7'), 4700);
  assert.equal(ohmsDe('470R'), 470);
  assert.equal(ohmsDe('4,7 kΩ'), 4700);
  assert.equal(ohmsDe('Jumper'), null);
  assert.equal(ohmsDe(undefined), null);
  const proche = (a, b) => assert.ok(Math.abs(a - b) <= b * 1e-9, `${a} ≈ ${b}`);
  proche(faradsDe('100n'), 1e-7);
  proche(faradsDe('1000u/16V'), 1e-3);
  proche(faradsDe('22p'), 22e-12);
  proche(faradsDe('1µ'), 1e-6);
  proche(faradsDe('1μ'), 1e-6); // mu grec
  proche(faradsDe('100 nF'), 1e-7);
  proche(faradsDe('0,1 µF'), 1e-7);
  assert.equal(faradsDe('verte'), null);
  assert.equal(faradsDe(undefined), null);
});

test('mise en forme : pF, nF, µF, Ω, kΩ, MΩ, trois chiffres significatifs', () => {
  assert.equal(fmtFarads(22e-12), '22 pF');
  assert.equal(fmtFarads(1e-12), '1 pF');
  assert.equal(fmtFarads(4.7e-10), '470 pF');
  assert.equal(fmtFarads(1e-9), '1 nF');
  assert.equal(fmtFarads(1e-7), '100 nF');
  assert.equal(fmtFarads(1e-6), '1 µF');
  assert.equal(fmtFarads(1e-3), '1000 µF');
  assert.equal(fmtFarads(2.2e-3), '2200 µF');
  assert.equal(fmtFarads(9.999e-10), '1 nF');
  assert.equal(fmtOhms(470), '470 Ω');
  assert.equal(fmtOhms(4700), '4,7 kΩ');
  assert.equal(fmtOhms(999999), '1 MΩ');
  assert.equal(fmtOhms(999.6), '1 kΩ');
  assert.equal(fmtOhms(2.2e6), '2,2 MΩ');
  assert.equal(fmtOhms(4990), '4,99 kΩ');
  assert.equal(fmtOhms(0.47), '0,47 Ω');
});

test('valeur lisible : tension décimale, préfixes, valeur absente', () => {
  assert.equal(valeurLisible('C1', '2200u/6.3V'), '2200 µF / 6,3 V');
  assert.equal(valeurLisible('C1', '1000u/16V'), '1000 µF / 16 V');
  assert.equal(valeurLisible('C3', '22p'), '22 pF');
  assert.equal(valeurLisible('C3', '1μ'), '1 µF');
  assert.equal(valeurLisible('R1', '1M'), '1 MΩ');
  assert.equal(valeurLisible('R1', '4k7'), '4,7 kΩ');
  assert.equal(valeurLisible('R1', undefined), '');
  assert.equal(valeurLisible('C1', null), '');
  assert.equal(valeurLisible('D5', '1N5822'), '1N5822');
  assert.equal(valeurLisible('LED5', 'verte'), 'verte');
  assert.equal(valeurLisible('R1', 'bizarre'), 'bizarre', 'valeur illisible : rendue telle quelle (le contrôle la signale)');
});

test('plage en clair : k, M, unités mêlées', () => {
  assert.equal(plageTexte('4,7k–22k'), '4,7–22 kΩ');
  assert.equal(plageTexte('470 Ω–2,2k'), '470 Ω–2,2 kΩ');
  assert.equal(plageTexte('330–560 Ω'), '330–560 Ω');
  assert.equal(plageTexte('100k–1M'), '100 kΩ–1 MΩ');
  assert.equal(plageTexte('1M–4,7M'), '1–4,7 MΩ');
  assert.equal(plageTexte('470–1k'), '470 Ω–1 kΩ');
  assert.equal(plageTexte('2k (pas 2,2k)'), '2 kΩ, pas 2,2 kΩ');
  assert.equal(plageTexte('100k ±1 % conseillé'), '100 kΩ ±1 % conseillé');
  assert.equal(plageTexte('10–100 µF'), '10–100 µF');
  assert.equal(plageTexte(''), '');
  assert.equal(plageTexte(undefined), '');
  assert.equal(conditionTexte('JP12 en 2-3'), 'quand JP12 est en 2-3');
  assert.equal(conditionTexte('jamais ≥ 1k'), 'jamais ≥ 1 kΩ');
  assert.equal(conditionTexte(''), '');
});

test('bornes d’une plage, en unité de base', () => {
  assert.deepEqual(bornes('4,7k–22k', false), { lo: 4700, hi: 22000 });
  assert.deepEqual(bornes('470 Ω–2,2k', false), { lo: 470, hi: 2200 });
  assert.deepEqual(bornes('470–1k', false), { lo: 470, hi: 1000 });
  assert.deepEqual(bornes('100k–1M', false), { lo: 1e5, hi: 1e6 });
  const c = bornes('47 nF–1 µF', true);
  assert.ok(Math.abs(c.lo - 47e-9) < 1e-15 && Math.abs(c.hi - 1e-6) < 1e-15);
  const pf = bornes('22–100 pF', true);
  assert.ok(Math.abs(pf.lo - 22e-12) < 1e-18 && Math.abs(pf.hi - 100e-12) < 1e-18);
  const mixte = bornes('470 pF–2,2 nF', true);
  assert.ok(Math.abs(mixte.lo - 470e-12) < 1e-18 && Math.abs(mixte.hi - 2.2e-9) < 1e-18);
  assert.ok(bornes('22–470 µF, ≥ 10 µF imposé', true), 'la contrainte après la virgule ne gêne pas');
  for (const illisible of ['0–10k', '4,7k à 22k', '10k', '', 'toute valeur, hors circuit', '22k–4,7k']) {
    assert.equal(bornes(illisible, false), null, `« ${illisible} »`);
  }
  assert.equal(bornes('4,7k–22k', true), null, 'des ohms pour un condensateur');
});

test('tolérance : classe inconnue ou plage vide → rien à afficher (le contrôle le signale)', () => {
  const base = { ref: 'R1', valeur: '10k', plage: '4,7k–22k', plageCondition: '', plageTag: '[estimé]' };
  assert.equal(tolerance({ ...base, classe: 'TOLÉRANT' }).texte, 'tolérant : 4,7–22 kΩ [estimé]');
  assert.equal(tolerance({ ...base, classe: 'TOLERANT' }), null);
  assert.equal(tolerance({ ...base, classe: 'PRÉCIS', plage: '' }), null);
  assert.equal(tolerance({ ...base, classe: '' }), null);
  assert.equal(tolerance(null), null);
  assert.equal(alternatives({ ...base, classe: 'TOLERANT' }), null);
  assert.equal(alternatives(null), null);
  assert.equal(alternatives({ ref: 'H1', valeur: 'M3', classe: '' }), null, 'pièce sans alternative connue');
});

test('alternatives : jamais un texte réduit à une étiquette', () => {
  const base = { ref: 'R1', valeur: '10k', classe: 'TOLÉRANT', plageCondition: '', plageTag: '[estimé]' };
  for (const plage of ['0–10k', '4,7k à 22k', '', '22k–4,7k']) {
    assert.equal(alternatives({ ...base, plage }), null, `plage « ${plage} »`);
  }
  assert.equal(alternatives({ ...base, valeur: 'dix kilos', plage: '4,7k–22k' }), null, 'valeur illisible');
  // Plage avec mégohms et plage en picofarads : lues comme les autres.
  assert.equal(alternatives({ ...base, valeur: '470k', plage: '100k–1M' }).texte, '560 kΩ (bonne), 390 kΩ (bonne), 330 kΩ (correcte), 680 kΩ (correcte), 270 kΩ (correcte) [estimé]');
  assert.equal(alternatives({ ref: 'C9', valeur: '22p', classe: 'TOLÉRANT', plage: '15–33 pF', plageCondition: '', plageTag: '[estimé]' }).texte, '15 pF (bonne), 33 pF (bonne) [estimé]');
  // Aucune valeur courante dans la plage, hors la valeur posée : la phrase le dit.
  assert.equal(alternatives({ ...base, valeur: '10k', plage: '9,5k–10,5k' }).texte, 'aucune autre valeur courante dans la plage [estimé]');
});

test('forme des données de tolérance : classe, plage, valeur, étiquette', () => {
  const ok = { ref: 'R1', valeur: '10k', classe: 'TOLÉRANT', plage: '4,7k–22k', plageCondition: '', plageTag: '[estimé]' };
  assert.equal(defautTolerance(ok), '');
  assert.match(defautTolerance({ ...ok, classe: 'TOLERANT' }), /classe « TOLERANT » inconnue/);
  assert.match(defautTolerance({ ...ok, classe: '' }), /classe absente/);
  assert.match(defautTolerance({ ...ok, plage: '' }), /plage vide/);
  assert.match(defautTolerance({ ...ok, plage: '0–10k' }), /plage « 0–10k » illisible/);
  assert.match(defautTolerance({ ...ok, plage: '4,7k à 22k' }), /illisible/);
  assert.match(defautTolerance({ ...ok, plage: '22k–47k' }), /hors de la plage/);
  assert.match(defautTolerance({ ...ok, valeur: 'dix' }), /valeur « dix » illisible/);
  assert.match(defautTolerance({ ...ok, plageTag: '' }), /étiquette de preuve/);
  assert.match(defautTolerance({ ...ok, plageTag: 'estimé' }), /étiquette de preuve/);
  assert.equal(defautTolerance({ ...ok, plage: 'toute valeur, hors circuit', plageTag: '[calculé]' }), '');
  const precis = { ...ok, classe: 'PRÉCIS', plage: '10k', plageTag: '[calculé]' };
  assert.equal(defautTolerance(precis), '');
  assert.equal(defautTolerance({ ...precis, plage: '10k ±1 % conseillé' }), '');
  assert.equal(defautTolerance({ ...precis, valeur: '2k', plage: '2k (pas 2,2k)' }), '');
  assert.equal(defautTolerance({ ...precis, plage: 'rapport R17-19 / R14-16 entre 1,2 et 2,0' }), '');
  assert.match(defautTolerance({ ...precis, plage: '12k' }), /différente de la valeur posée/);
  assert.match(defautTolerance({ ...precis, plage: '4,7k–22k' }), /ni une valeur seule, ni un rapport/);
  assert.equal(defautTolerance({ ref: 'C2', valeur: '100u/16V', classe: 'PRÉCIS', plage: '100 µF', plageCondition: 'ne pas augmenter', plageTag: '[simulé]' }), '');
  // Pièces sans tolérance (diodes, connecteurs…) : rien à contrôler.
  assert.equal(defautTolerance({ ref: 'D5', valeur: '1N5822', classe: '' }), '');
});

test('bagues de couleur en 1 % (5 bagues)', () => {
  assert.equal(bagues1pc('100k'), 'marron-noir-noir-orange-marron');
  assert.equal(bagues1pc('18k'), 'marron-gris-noir-rouge-marron');
  assert.equal(bagues1pc('4.7k'), 'jaune-violet-noir-marron-marron');
  assert.equal(bagues1pc('470'), 'jaune-violet-noir-noir-marron');
  assert.equal(bagues1pc('10'), 'marron-noir-noir-or-marron');
  assert.equal(bagues1pc('1'), 'marron-noir-noir-argent-marron');
  assert.equal(bagues1pc('1M'), 'marron-noir-noir-jaune-marron');
  assert.equal(bagues1pc('0.1'), null);
  assert.equal(bagues1pc('verte'), null);
});
