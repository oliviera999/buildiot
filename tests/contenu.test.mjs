// Contrôle du contenu des guides (scripts/controles/contenu.mjs), sans navigateur, puis sur le site construit.
// Lancer après « npm run build » : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import controleContenu, { complementsHorsCrochets, crochetsBruts, oubliesLaisseVide, EN_ATTENTE_OLIV } from '../scripts/controles/contenu.mjs';
import { GUIDES, charger } from '../lib/modele.mjs';
import { rendreLigneBrut } from '../lib/rendu.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const extraits = (md) => complementsHorsCrochets(md).map((c) => c.extrait);

test('un complément écrit après une marque [RELIRE …] est signalé', () => {
  assert.deepEqual(extraits('Total : 24 résistances. [RELIRE OLIV] pour les rôles.'), ['[RELIRE OLIV] pour les rôles.']);
  assert.deepEqual(extraits('[RELIRE POLARITÉ — OPUS] Toute cette étape. Lis la section 5.3.'), ['[RELIRE POLARITÉ — OPUS] Toute cette étape.']);
  assert.deepEqual(extraits('[RELIRE POLARITÉ — OPUS] Toute cette section. Les repères viennent du dépôt.'), ['[RELIRE POLARITÉ — OPUS] Toute cette section.']);
  assert.deepEqual(extraits("[RELIRE OLIV] Liste de départ, à compléter avec le matériel réel de l'atelier."), ["[RELIRE OLIV] Liste de départ, à compléter avec le matériel réel de l'atelier."]);
  assert.equal(complementsHorsCrochets('ligne 1\n\nGarde-en deux. [RELIRE POLARITÉ — OPUS] pour JP1 et JP22.')[0].ligne, 3);
});

test('une marque qui porte son complément dans ses crochets, ou suivie du texte du guide, passe', () => {
  for (const md of [
    'Total : 24 résistances. [RELIRE OLIV : pour les rôles]',
    '[RELIRE POLARITÉ — OPUS : toute cette étape] Lis la section 5.3 du Guide commun.',
    '- ☐ Un adulte est présent dans la pièce. [RELIRE OLIV]',
    '| 220 Ω | R20, R21 | 2 | Série sur le signal de chaque servo [RELIRE OLIV] | ☐ | ☐ |',
    'Le centre est le +. [RELIRE POLARITÉ — OPUS] [à vérifier sur la pièce réelle]',
    '[RELIRE — corrigé par relecture] Une seule source à la fois. [RELIRE OLIV]',
    '**Ordre de mise sous tension (proposé, à valider par Oliv).** Un adulte branche le 12 V. [à vérifier] [RELIRE OLIV]',
  ]) assert.deepEqual(extraits(md), [], md);
});

test('le complément rangé dans la marque disparaît du rendu, sans bout de phrase orphelin', () => {
  // Le rendu pose une espace insécable avant « : » : on compare aux espaces près.
  assert.equal(rendreLigneBrut('Total : 24 résistances. [RELIRE OLIV : pour les rôles]').replace(/\s/g, ' '), 'Total : 24 résistances.');
  assert.match(rendreLigneBrut('Total : 24 résistances. [RELIRE OLIV] pour les rôles.'), /pour les rôles/, 'ancienne écriture : le complément restait affiché');
});

test('un crochet resté dans le texte d’une page est signalé, avec sa nature', () => {
  assert.deepEqual(crochetsBruts('Tu poses un 100 µF 16 V simulé. Rien à signaler.'), []);
  assert.match(crochetsBruts('un 100 µF [signalé par la session des visuels 3D]')[0].nature, /crochet inconnu/);
  assert.match(crochetsBruts('la chute vaut 0,3 V [Simulé]')[0].nature, /étiquette de preuve non rendue/);
  assert.match(crochetsBruts('Voir [IMAGE section 3 : les six gestes] ci-dessous')[0].nature, /marqueur non rendu/);
  assert.match(crochetsBruts('une marque [RELIRE OLIV')[0].nature, /marqueur non rendu/);
  assert.equal(crochetsBruts('fin de note] suite')[0].nature, 'crochet fermant seul');
});

test('une pièce laissée vide ici et posée ailleurs doit être dans la colonne « Laissé vide »', () => {
  const profil = (ligne) => ({ nonPoses: ['R40', 'C5', 'JP2'], ouverture: { md: `| Zone | Posé sur msp1 | Laissé vide sur msp1 |\n|---|---|---|\n${ligne}` } });
  const ailleurs = new Set(['R40', 'C5', 'Q11']);
  assert.deepEqual(oubliesLaisseVide(profil('| 12 V | rien | J26, Q11, D8, D9 |'), ailleurs), ['R40', 'C5']);
  assert.deepEqual(oubliesLaisseVide(profil('| 12 V | R40 | J26, Q11, D8, D9, C5 |'), ailleurs), ['R40'], 'cité dans une autre colonne : ne compte pas');
  assert.deepEqual(oubliesLaisseVide(profil('| 12 V | rien | J26, Q11, D8, D9, R40, C5 |'), ailleurs), [], 'JP2, posé nulle part, n’est pas exigé');
});

test('les cinq guides et leurs pages passent le contrôle ; les exceptions laissées à Oliv servent encore', () => {
  const erreurs = [];
  const avertissements = [];
  const infos = [];
  controleContenu({ modele: charger(), RACINE, SITE, err: (m) => erreurs.push(m), avert: (m) => avertissements.push(m), info: (m) => infos.push(m) });
  assert.deepEqual(erreurs, []);
  assert.deepEqual(avertissements, [], 'une exception de EN_ATTENTE_OLIV ne sert plus : la retirer');
  assert.match(infos[0], new RegExp(`${EN_ATTENTE_OLIV.length} ligne\\(s\\) en attente`));
});

test('pages des guides : plus aucun bout de phrase de relecture affiché', () => {
  for (const g of GUIDES) {
    const page = join(SITE, 'guide', g, 'index.html');
    assert.ok(existsSync(page), `/guide/${g}/ absente : lancer « npm run build »`);
    const html = readFileSync(page, 'utf8');
    const reste = html.match(/\. pour les rôles\.|Toute cette (?:étape|section)\. |\. pour (?:C2, C3|JP1)|et sont des marques de relecture|Liste de départ, à compléter/g);
    assert.deepEqual(reste, null, `/guide/${g}/ : bout de phrase de relecture affiché`);
  }
});
