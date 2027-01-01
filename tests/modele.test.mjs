// Modèle des guides (lib/modele.mjs), sans navigateur : liste des profils, guide commun,
// découpage des guides, forme de data/profils.yml et de data/a-trancher.yml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { charger, decouper, controlerProfils, controlerPoints, PROFILS, GUIDES } from '../lib/modele.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const reglages = () => yaml.load(readFileSync(join(RACINE, 'data', 'profils.yml'), 'utf8'));
const modele = charger();

test('la liste des profils vient de data/profils.yml, dans le même ordre', () => {
  assert.deepEqual(PROFILS, Object.keys(reglages()).filter((id) => id !== 'commun'));
  assert.deepEqual(GUIDES, ['commun', ...PROFILS]);
  assert.deepEqual(modele.profils.map((p) => p.id), PROFILS);
  assert.deepEqual(modele.guides.map((g) => g.id), GUIDES);
  for (const g of modele.guides) assert.ok(g.nom && g.resume, `${g.id} : nom et résumé`);
});

test('guide commun : un seul objet, avec son numéro de révision', () => {
  assert.equal(modele.guides[0], modele.commun, '« commun » et « guides[0] » sont le même objet');
  for (const g of modele.guides) {
    assert.ok(Number.isInteger(g.source?.revision), `${g.id} : numéro de révision du texte`);
    assert.ok(g.titre, `${g.id} : titre`);
  }
});

test('decouper : mêmes sections avec des fins de ligne de Windows (CRLF)', () => {
  const lf = '---\ntitre: "Guide d\'essai"\nsource:\n  revision: 3\n---\n\n## Ouverture\n\nTexte.\n\n## Étape 1 : résistances\n\n| Réf. | Rôle |\n|---|---|\n| R1 | Limite le courant |\n';
  const attendu = decouper(lf);
  assert.equal(attendu.entete.titre, "Guide d'essai");
  assert.deepEqual(attendu.sections.map((s) => [s.id, s.titreCourt, s.etape]), [['ouverture', 'Ouverture', null], ['etape-1', 'Résistances', 1]]);
  assert.deepEqual(decouper(lf.replace(/\n/g, '\r\n')), attendu);
  assert.deepEqual(decouper('\uFEFF' + lf), attendu, 'marque d\'ordre des octets en tête de fichier');
});

test('data/profils.yml : le fichier du dépôt est bien formé', () => {
  assert.deepEqual(controlerProfils(reglages()), []);
});

test('data/profils.yml : message clair si « nom » manque, si un champ est inconnu, si une option est mal écrite', () => {
  const r = reglages();
  delete r.msp1.nom;
  assert.deepEqual(controlerProfils(r), ['« msp1 » : champ « nom » absent ou vide']);

  const r2 = reglages();
  r2.n3pp.couleurs = '#fff';
  r2.n3pp.entree.options[0].alim = ['J9'];
  const pb = controlerProfils(r2);
  assert.equal(pb.length, 2);
  assert.match(pb[0], /« n3pp » : champ inconnu « couleurs »/);
  assert.match(pb[1], /option 1 de « entree » \(« j2 »\) : « alim » doit être une liste prise dans J1, J2/);

  assert.match(controlerProfils({ msp1: { nom: 'msp1', resume: 'x' } })[0], /« commun » \(guide commun\) est absente/);
  assert.match(controlerProfils(null)[0], /liste de guides/);
});

const REFS = { msp1: ['R1', 'J13'], n3pp: ['R1', 'J2'] };
const point = (plus) => ({ id: 'essai', profils: ['msp1'], refs: ['R1'], question: 'Quelle valeur ?', statut: 'a-trancher', provisoire: 'En attendant : 10 kΩ.', ...plus });

test('data/a-trancher.yml : le fichier du dépôt est bien formé', () => {
  const refs = Object.fromEntries(modele.profils.map((p) => [p.id, Object.keys(p.pieces)]));
  assert.deepEqual(controlerPoints(modele.points, refs).erreurs, []);
});

test('data/a-trancher.yml : fautes de forme dites clairement', () => {
  const erreurs = (p) => controlerPoints([p], REFS).erreurs;
  assert.deepEqual(erreurs(point()), []);
  assert.match(erreurs(point({ statut: 'tranche' }))[0], /point « essai » : statut « tranche » inconnu \(statuts connus : a-trancher, a-verifier, decide\)/);
  assert.match(erreurs(point({ profils: ['msp2'] }))[0], /profil inconnu « msp2 »/);
  assert.match(erreurs(point({ profils: undefined }))[0], /« profils » doit être une liste non vide/);
  assert.match(erreurs(point({ refs: ['R99'] }))[0], /la référence R99 n'est posée sur aucun de ses profils \(msp1\)/);
  assert.match(erreurs(point({ refs: undefined }))[0], /« refs » doit être une liste/);
  assert.match(erreurs(point({ bloque_mise_sous_tention: true }))[0], /champ inconnu « bloque_mise_sous_tention »/);
  assert.match(erreurs(point({ statut: 'decide' }))[0], /un point décidé garde sa « decision »/);
  assert.match(erreurs(point({ question: '' }))[0], /« question » absent ou vide/);
  assert.match(controlerPoints([point(), point()], REFS).erreurs[0], /identifiant déjà pris/);
  assert.match(controlerPoints({}, REFS).erreurs[0], /liste de points/);
});

test('data/a-trancher.yml : un point non décidé que le site n\'affiche nulle part est signalé', () => {
  const avert = (p) => controlerPoints([p], REFS).avertissements;
  assert.deepEqual(avert(point()), []);
  assert.match(avert(point({ refs: [] }))[0], /point « essai » : pas encore décidé et sans référence/);
  assert.deepEqual(avert(point({ refs: [], bloque_mise_sous_tension: true })), [], 'affiché dans le verrou de mise sous tension');
  assert.deepEqual(avert(point({ refs: [], statut: 'decide', decision: 'Fait.' })), [], 'un point décidé n\'a plus à s\'afficher');
  assert.match(avert(point({ profils: ['msp1', 'n3pp'], refs: ['J13'] }))[0], /aucune de ses références n'est posée sur n3pp/);
});
