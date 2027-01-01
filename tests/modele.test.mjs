// Modèle des guides (lib/modele.mjs), sans navigateur : liste des profils, guide commun,
// découpage des guides, pièces citées, forme de data/profils.yml et de data/a-trancher.yml,
// et référence figée des passages de sécurité (scripts/figer-securite.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { charger, decouper, refsCitees, controlerProfils, controlerPoints, PROFILS, GUIDES } from '../lib/modele.mjs';
import { texteDuBloc, passagesDeSecurite, figer, controlerSecurite, lireReference, MOTS_SECURITE } from '../scripts/figer-securite.mjs';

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

test('pièces citées : « C1 à C9 » des contrôles ne vaut pas pour les condensateurs', () => {
  const sections = (etape, controles) => [
    { titre: 'Étape 7 : condensateurs électrolytiques', md: etape },
    { titre: 'Contrôles avant mise sous tension, version essai', md: controles },
  ];
  const c = refsCitees(sections('Pose C1 et C12. Les résistances R43 à R47 sont déjà là. Puis fais les contrôles du guide commun : C1 à C7 d\'abord.', '| C7. La source | … |\n\nRefais C8 et C9.'));
  assert.ok(c.has('C1') && c.has('C12'), 'cités dans leur étape');
  assert.ok(['R43', 'R45', 'R47'].every((r) => c.has(r)), 'une plage est développée');
  for (const r of ['C2', 'C5', 'C7', 'C8', 'C9']) assert.ok(!c.has(r), `${r} n'est cité que comme contrôle`);
  // Les autres références comptent partout, section des contrôles comprise.
  assert.ok(refsCitees(sections('Rien.', 'Mesure sur TP2. Les contrôles touchent aussi JP22.')).has('TP2'));
  assert.ok(refsCitees(sections('Rien.', 'Les contrôles touchent aussi JP22.')).has('JP22'));
  // Sur les vrais guides : chaque condensateur posé reste cité hors des contrôles.
  for (const p of modele.profils) {
    const cites = refsCitees(p.sections);
    assert.deepEqual(Object.keys(p.pieces).filter((r) => !cites.has(r)), [], `${p.id} : pièces jamais citées`);
  }
});

// ---------- Référence figée des passages de sécurité ----------

const GUIDE_ESSAI = `---
titre: "Guide d'essai"
---

## Ouverture

Ce guide d'essai sert aux tests. Il ne parle de rien de risqué ici… sauf ce mot.

**Règle.** Ne branche **jamais** la carte tant qu'un adulte n'a pas vérifié le câblage. [RELIRE OLIV]

Le condensateur C5 tient au moins 25 V : ≥ 25 V obligatoire, bande claire côté négatif.

- ☐ On porte les lunettes quand on coupe des pattes.
- ☐ On range la table.

| Pièces d'alimentation | Profils |
|---|---|
| Q12, R57, D12 | les quatre |

| Valeur | Réf. |
|---|---|
| 10 kΩ | R5 |

Une phrase ordinaire, sans rien de particulier.
`;
const reference = () => figer({ essai: GUIDE_ESSAI });
const ecarts = (md) => controlerSecurite(reference(), { essai: md });

test('sécurité : texte exact d\'un bloc, sans mise en forme ni marque de relecture', () => {
  assert.equal(texteDuBloc('**Règle.** Ne branche **jamais** la carte. [RELIRE OLIV]'), 'Règle. Ne branche jamais la carte.');
  assert.equal(texteDuBloc('- ☐ Un adulte est présent. [RELIRE OLIV : à confirmer avec le règlement] [RELIRE POLARITÉ — OPUS pour C2, C3]'), '☐ Un adulte est présent.');
  assert.equal(texteDuBloc('| C5 | 470 µF / 25 V (≥ 25 V obligatoire [estimé]) | a \\| b |'), 'C5 470 µF / 25 V (≥ 25 V obligatoire [estimé]) a | b');
  assert.equal(texteDuBloc('> **Pour aller plus loin.**  Voir la [planche](/img/x.svg)\n> et `+5V`.'), 'Pour aller plus loin. Voir la planche et +5V.');
});

test('sécurité : ce qui entre dans la référence', () => {
  const p = passagesDeSecurite(GUIDE_ESSAI);
  assert.deepEqual(p, [
    'Ce guide d\'essai sert aux tests. Il ne parle de rien de risqué ici… sauf ce mot.',
    'Règle. Ne branche jamais la carte tant qu\'un adulte n\'a pas vérifié le câblage.',
    'Le condensateur C5 tient au moins 25 V : ≥ 25 V obligatoire, bande claire côté négatif.',
    '☐ On porte les lunettes quand on coupe des pattes.',
    'Pièces d\'alimentation Profils',
    'Q12, R57, D12 les quatre', // ligne d'un tableau dont l'en-tête parle d'alimentation
  ]);
  // Le texte d'une marque de relecture ne fait pas d'un bloc un passage de sécurité.
  assert.deepEqual(passagesDeSecurite('Sept capuchons. [RELIRE POLARITÉ — OPUS pour JP1]'), []);
  for (const mot of ['adulte', 'surveillance', 'lunettes', 'batterie', 'à l\'envers', '230 V', 'secteur', 'jamais', 'mise sous tension', 'court-circuit', 'polarité', 'cathode']) {
    assert.ok(MOTS_SECURITE.test(`Un texte avec ${mot} dedans.`), `« ${mot} » fait un passage de sécurité`);
  }
  assert.ok(!MOTS_SECURITE.test('Le profil ffp5cs 230 V et le profil ffp5cs 12 V.'), 'le nom d\'un profil ne suffit pas');
});

test('sécurité : rien ne bouge, rien n\'est signalé ; travailler sur les marques [RELIRE …] ne déclenche rien', () => {
  assert.deepEqual(ecarts(GUIDE_ESSAI), []);
  assert.deepEqual(ecarts(GUIDE_ESSAI.replace(' [RELIRE OLIV]', '')), []);
  assert.deepEqual(ecarts(GUIDE_ESSAI.replace('[RELIRE OLIV]', '[RELIRE OLIV : complément rangé dans les crochets] [RELIRE POLARITÉ — OPUS]')), []);
  assert.deepEqual(ecarts(GUIDE_ESSAI.replace('Une phrase ordinaire', 'Une phrase banale')), [], 'un bloc hors sécurité se modifie librement');
  assert.deepEqual(ecarts(GUIDE_ESSAI.replace('**Règle.**', 'Règle.').replace(/\n/g, '\r\n')), [], 'mise en forme et fins de ligne ne comptent pas');
});

test('sécurité : un avertissement retiré fait échouer', () => {
  const e = ecarts(GUIDE_ESSAI.replace(/\*\*Règle\.\*\*[^\n]*\n\n/, ''));
  assert.equal(e.length, 1);
  assert.match(e[0], /^essai : avertissement retiré ou modifié : « Règle\. Ne branche jamais la carte/);
  assert.match(e[0], /à valider par Oliv, puis « node scripts\/figer-securite\.mjs »$/);
  assert.equal(ecarts(GUIDE_ESSAI.replace('- ☐ On porte les lunettes quand on coupe des pattes.\n', '')).length, 1, 'une puce retirée');
  assert.equal(ecarts(GUIDE_ESSAI.replace('| Q12, R57, D12 | les quatre |\n', '')).length, 1, 'une ligne du tableau des pièces d\'alimentation retirée');
});

test('sécurité : un avertissement atténué fait échouer, même d\'un seul mot ou d\'un seul signe', () => {
  const adouci = ecarts(GUIDE_ESSAI.replace('Ne branche **jamais** la carte', 'Évite de brancher la carte'));
  assert.equal(adouci.length, 1);
  assert.match(adouci[0], /avertissement retiré ou modifié : « Règle\. Ne branche jamais la carte.* » est devenu « Règle\. Évite de brancher la carte/);
  // Adouci au point de ne plus contenir aucun mot de la liste : toujours vu, avec l'avant et l'après.
  const efface = ecarts(GUIDE_ESSAI.replace('- ☐ On porte les lunettes quand on coupe des pattes.', '- ☐ On porte des protections quand on coupe des pattes.'));
  assert.equal(efface.length, 1);
  assert.match(efface[0], /« ☐ On porte les lunettes quand on coupe des pattes\. » est devenu « ☐ On porte des protections quand on coupe des pattes\. »/);
  const signe = ecarts(GUIDE_ESSAI.replace('≥ 25 V', '≤ 25 V'));
  assert.equal(signe.length, 1, '« ≥ » devenu « ≤ »');
  assert.match(signe[0], /est devenu/);
  assert.equal(ecarts(GUIDE_ESSAI.replace('un adulte', 'quelqu\'un')).length, 1);
  assert.equal(ecarts(GUIDE_ESSAI.replace('Q12, R57, D12', 'Q12, R57')).length, 1, 'une pièce d\'alimentation retirée de la liste');
});

test('sécurité : un passage nouveau doit être figé ; un guide absent ou une référence illisible sont signalés', () => {
  const e = ecarts(`${GUIDE_ESSAI}\nDanger : le fer reste chaud longtemps.\n`);
  assert.equal(e.length, 1);
  assert.match(e[0], /^essai : nouveau passage de sécurité, pas encore figé : « Danger : le fer reste chaud longtemps\. »/);
  // Un passage présent deux fois doit le rester.
  const double = `${GUIDE_ESSAI}\n- ☐ On porte les lunettes quand on coupe des pattes.\n`;
  assert.equal(controlerSecurite(figer({ essai: double }), { essai: GUIDE_ESSAI }).length, 1);
  assert.match(controlerSecurite(reference(), { essai: GUIDE_ESSAI, autre: 'Texte.' })[0], /^autre : guide absent de data\/securite\.lock\.json/);
  assert.match(controlerSecurite(reference(), {})[0], /^essai : guide présent dans data\/securite\.lock\.json mais plus dans le dépôt/);
  assert.match(controlerSecurite(null, { essai: GUIDE_ESSAI })[0], /référence illisible/);
});

test('sécurité : la référence du dépôt couvre chaque guide', () => {
  const ref = lireReference();
  assert.ok(ref, 'data/securite.lock.json lisible');
  assert.deepEqual(Object.keys(ref.guides), GUIDES);
  for (const g of GUIDES) assert.ok(ref.guides[g].length > 10, `${g} : des passages figés`);
});
