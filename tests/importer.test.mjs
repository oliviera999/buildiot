// Garde-fous du script d'import de la carte (scripts/importer-n3u.mjs), sans navigateur et sans clone :
// une mauvaise commande doit s'arrêter avec un message clair, sans rien écrire dans source/n3u/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lancer = (...args) => spawnSync(process.execPath, ['scripts/importer-n3u.mjs', ...args], { cwd: RACINE, encoding: 'utf8' });
const empreinteProvenance = () => createHash('sha256').update(fs.readFileSync(path.join(RACINE, 'source/n3u/PROVENANCE.json'))).digest('hex');
const rienEcrit = (avant) => {
  assert.equal(empreinteProvenance(), avant, 'source/n3u/PROVENANCE.json intact');
  for (const d of ['source/n3u.import', 'source/n3u.ancien']) assert.ok(!fs.existsSync(path.join(RACINE, d)), `${d} n'existe pas`);
};

test('importer-n3u : sans chemin de clone, le mode d’emploi s’affiche avec les deux options', () => {
  const avant = empreinteProvenance();
  const r = lancer();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Il manque le chemin du clone/);
  assert.match(r.stderr, /--glb-seulement/);
  assert.match(r.stderr, /--accepter-etapes/);
  rienEcrit(avant);
});

test('importer-n3u : une option mal tapée est refusée (elle ne lance pas un import complet)', () => {
  const avant = empreinteProvenance();
  const r = lancer('/chemin/quelconque', '--glb-seul');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Option inconnue : --glb-seul/);
  rienEcrit(avant);
});

test('importer-n3u : les deux options ensemble sont refusées', () => {
  const avant = empreinteProvenance();
  const r = lancer('/chemin/quelconque', '--glb-seulement', '--accepter-etapes');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ne vont pas ensemble/);
  rienEcrit(avant);
});

test('importer-n3u : un dossier qui n’est pas un clone de n3_firmwires est refusé avec un message clair', () => {
  const avant = empreinteProvenance();
  const vide = fs.mkdtempSync(path.join(os.tmpdir(), 'buildiot-import-'));
  try {
    const r = lancer(vide);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Dossier introuvable/);
    assert.match(r.stderr, /racine d'un clone de oliviera999\/n3_firmwires/);
    rienEcrit(avant);
  } finally {
    fs.rmSync(vide, { recursive: true, force: true });
  }
});
