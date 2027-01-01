// Copie figée des données de la carte depuis un clone de oliviera999/n3_firmwires.
// Usage : node scripts/importer-n3u.mjs <chemin du clone n3_firmwires> [--glb-seulement | --accepter-etapes]
//   --glb-seulement    ne refait que les modèles 3D (GLB compressés et boîtes), sans toucher aux étapes ni aux images ;
//   --accepter-etapes  réimporte tout même si un etapes.json a changé (après l'avoir vérifié à la main, voir plus bas).
// Le dossier source/n3u/ n'est jamais édité à la main : on relance ce script.
//
// Modèles 3D (mode Explorer) : les GLB d'origine (≈ 8 Mo) sont compressés en meshopt, sans
// simplification ni fusion de nœuds, et seul le GLB compressé est versionné. Les empreintes du
// GLB d'origine et du GLB compressé vont dans PROVENANCE.json.
// Sécurité des données : avant tout réimport complet, les etapes.json sont comparés à ceux déjà
// importés. S'ils changent, le script n'importe que les GLB (les guides ont été relus sur
// l'ancienne version) et le dit ; le changement des étapes se traite alors à part, à la main.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { compresserGlb } from '../lib/explorer.mjs';

const clone = process.argv[2];
let glbSeulement = process.argv.includes('--glb-seulement');
// --accepter-etapes : réimport complet malgré un etapes.json modifié, après avoir vérifié à la main
// que le changement ne touche pas ce que les guides citent (ex. champs ajoutés par n3_firmwires).
const accepterEtapes = process.argv.includes('--accepter-etapes');
if (!clone) {
  console.error('Usage : node scripts/importer-n3u.mjs <chemin du clone n3_firmwires> [--glb-seulement | --accepter-etapes]');
  console.error('  --glb-seulement    ne refait que les modèles 3D, sans toucher aux étapes ni aux images');
  console.error('  --accepter-etapes  réimporte tout même si un etapes.json a changé (à vérifier à la main avant)');
  process.exit(1);
}
const base = path.join(clone, 'hardware/n3-universal/exports/guide-soudure');
const dest = path.resolve('source/n3u');
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const git = (...a) => execFileSync('git', ['-C', clone, ...a], { encoding: 'utf8' }).trim();
const ancienne = fs.existsSync(path.join(dest, 'PROVENANCE.json')) ? JSON.parse(fs.readFileSync(path.join(dest, 'PROVENANCE.json'), 'utf8')) : null;

// Les etapes.json ont-ils changé depuis le dernier import ?
if (ancienne && !glbSeulement && !accepterEtapes) {
  const changes = PROFILS.filter((p) => ancienne.fichiers[`${p}/etapes.json`] !== sha(path.join(base, p, 'etapes.json')));
  if (changes.length) {
    console.warn(`etapes.json différent pour ${changes.join(', ')} : import des GLB seulement (voir l'en-tête du script).`);
    glbSeulement = true;
  }
}

const empreintes = glbSeulement && ancienne ? { ...ancienne.fichiers } : {};
const copier = (src, rel) => {
  const out = path.join(dest, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(src, out);
  empreintes[rel] = sha(out);
};
if (!glbSeulement) fs.rmSync(dest, { recursive: true, force: true });

const modele3d = { depot_commit: git('rev-parse', 'HEAD'), outil: 'glTF Transform 4.5.1, meshopt (niveau medium), sans simplification, sans fusion de nœuds', profils: {} };
for (const p of PROFILS) {
  for (const f of fs.readdirSync(path.join(base, p)).sort()) {
    const src = path.join(base, p, f);
    if (f.endsWith('.glb')) {
      const rel = `${p}/${f}`;
      const sortie = path.join(dest, rel);
      const boites = await compresserGlb(src, sortie);
      empreintes[rel] = sha(sortie);
      // Boîtes englobantes des pièces (dérivées du GLB d'origine) : voir lib/explorer.mjs.
      const relBoites = rel.replace(/\.glb$/, '.boites.json');
      fs.writeFileSync(path.join(dest, relBoites), JSON.stringify(boites) + '\n');
      empreintes[relBoites] = sha(path.join(dest, relBoites));
      modele3d.profils[p] = {
        fichier: f,
        origine_sha256: sha(src),
        origine_octets: fs.statSync(src).size,
        compresse_octets: fs.statSync(sortie).size,
      };
    } else if (!glbSeulement && (f.endsWith('.json') || f.endsWith('.png'))) copier(src, `${p}/${f}`);
  }
}
// Planche des couleurs de bagues des résistances (générée par n3_firmwires, tools/couleurs_resistances.py).
copier(path.join(clone, 'hardware/n3-universal/exports/couleurs-resistances.svg'), 'couleurs-resistances.svg');
// Les portraits d'Olu viennent des Docs des guides (src/assets/img/olu/), pas des poses du dépôt.

const provenance = glbSeulement && ancienne
  ? { ...ancienne, modele_3d: modele3d, fichiers: empreintes }
  : {
      depot: 'oliviera999/n3_firmwires',
      dossier: 'hardware/n3-universal/exports/guide-soudure',
      commit: git('rev-parse', 'HEAD'),
      date_commit: git('log', '-1', '--format=%cI'),
      importe_le: new Date().toISOString().slice(0, 10),
      modele_3d: modele3d,
      fichiers: empreintes,
    };
fs.writeFileSync(path.join(dest, 'PROVENANCE.json'), JSON.stringify(provenance, null, 2) + '\n');
console.log(`${Object.keys(empreintes).length} fichiers copiés depuis ${provenance.commit.slice(0, 7)}`);
