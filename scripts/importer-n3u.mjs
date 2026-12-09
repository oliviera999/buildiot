// Copie figée des données de la carte depuis un clone de oliviera999/n3_firmwires.
// Usage : node scripts/importer-n3u.mjs <chemin du clone n3_firmwires>
// Le dossier source/n3u/ n'est jamais édité à la main : on relance ce script.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const clone = process.argv[2];
if (!clone) {
  console.error('Usage : node scripts/importer-n3u.mjs <clone n3_firmwires>');
  process.exit(1);
}
const base = path.join(clone, 'hardware/n3-universal/exports/guide-soudure');
const dest = path.resolve('source/n3u');
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];

fs.rmSync(dest, { recursive: true, force: true });
const empreintes = {};
const copier = (src, rel) => {
  const out = path.join(dest, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(src, out);
  empreintes[rel] = createHash('sha256').update(fs.readFileSync(out)).digest('hex');
};

for (const p of PROFILS) {
  for (const f of fs.readdirSync(path.join(base, p))) {
    // Les GLB (≈ 8 Mo) arrivent avec le mode Explorer (J3), compressés.
    if (f.endsWith('.json') || f.endsWith('.png')) copier(path.join(base, p, f), `${p}/${f}`);
  }
}
// Les portraits d'Olu viennent des Docs des guides (src/assets/img/olu/), pas des poses du dépôt.

const git = (...a) => execFileSync('git', ['-C', clone, ...a], { encoding: 'utf8' }).trim();
const provenance = {
  depot: 'oliviera999/n3_firmwires',
  dossier: 'hardware/n3-universal/exports/guide-soudure',
  commit: git('rev-parse', 'HEAD'),
  date_commit: git('log', '-1', '--format=%cI'),
  importe_le: new Date().toISOString().slice(0, 10),
  fichiers: empreintes,
};
fs.writeFileSync(path.join(dest, 'PROVENANCE.json'), JSON.stringify(provenance, null, 2) + '\n');
console.log(`${Object.keys(empreintes).length} fichiers copiés depuis ${provenance.commit.slice(0, 7)}`);
