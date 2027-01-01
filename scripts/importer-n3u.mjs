// Copie figée des données de la carte depuis un clone de oliviera999/n3_firmwires.
// Usage : node scripts/importer-n3u.mjs <chemin du clone n3_firmwires> [--glb-seulement | --accepter-etapes]
//   --glb-seulement    ne refait que les modèles 3D (GLB compressés et boîtes), sans toucher aux étapes,
//                      aux images ni à la planche des couleurs ;
//   --accepter-etapes  réimporte tout même si un etapes.json a changé (après l'avoir vérifié à la main, voir plus bas).
// Le dossier source/n3u/ n'est jamais édité à la main : on relance ce script.
//
// Modèles 3D (mode Explorer) : les GLB d'origine (≈ 8 Mo) sont compressés en meshopt, sans
// simplification ni fusion de nœuds, et seul le GLB compressé est versionné. Les empreintes du
// GLB d'origine et du GLB compressé vont dans PROVENANCE.json.
// Sécurité des données : avant tout réimport complet, les etapes.json sont comparés à ceux déjà
// importés. S'ils changent, le script n'importe que les GLB (les guides ont été relus sur
// l'ancienne version) et le dit. Pour importer quand même les nouvelles étapes : vérifier à la main
// que le changement ne touche pas ce que les guides citent, puis relancer avec --accepter-etapes.
// Rien n'est écrit dans source/n3u/ avant la fin : l'import se fait dans un dossier d'attente, échangé
// d'un coup avec l'ancien. Une erreur en cours de route laisse donc source/n3u/ intact.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compresserGlb } from '../lib/explorer.mjs';
import { PROFILS } from '../lib/modele.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPTIONS = ['--glb-seulement', '--accepter-etapes'];

function arreter(message, usage = false) {
  console.error(message);
  if (usage) {
    console.error('Usage : node scripts/importer-n3u.mjs <chemin du clone n3_firmwires> [--glb-seulement | --accepter-etapes]');
    console.error('  --glb-seulement    ne refait que les modèles 3D, sans toucher aux étapes, aux images ni à la planche des couleurs');
    console.error('  --accepter-etapes  réimporte tout même si un etapes.json a changé (à vérifier à la main avant)');
  }
  process.exit(1);
}

// ---------- Ce qui est demandé ----------
const args = process.argv.slice(2);
const inconnues = args.filter((a) => a.startsWith('-') && !OPTIONS.includes(a));
if (inconnues.length) arreter(`Option inconnue : ${inconnues.join(', ')}. Rien n'a été importé.`, true);
const chemins = args.filter((a) => !a.startsWith('-'));
if (chemins.length !== 1) arreter(chemins.length ? 'Un seul chemin de clone est attendu.' : 'Il manque le chemin du clone de n3_firmwires.', true);
let glbSeulement = args.includes('--glb-seulement');
const accepterEtapes = args.includes('--accepter-etapes');
if (glbSeulement && accepterEtapes) arreter('--glb-seulement et --accepter-etapes ne vont pas ensemble : le premier ne touche pas aux étapes.', true);

// ---------- Ce qu'il y a dans le clone ----------
const clone = path.resolve(chemins[0]);
const exportsCarte = path.join(clone, 'hardware/n3-universal/exports');
const base = path.join(exportsCarte, 'guide-soudure');
const planche = path.join(exportsCarte, 'couleurs-resistances.svg');
if (!fs.existsSync(base)) arreter(`Dossier introuvable : ${base}\nLe chemin donné doit être la racine d'un clone de oliviera999/n3_firmwires.`);
for (const p of PROFILS) {
  for (const f of ['etapes.json', `n3u-${p}.glb`]) {
    if (!fs.existsSync(path.join(base, p, f))) arreter(`Fichier attendu introuvable dans le clone : ${path.join(base, p, f)}`);
  }
}
if (!fs.existsSync(planche)) arreter(`Fichier attendu introuvable dans le clone : ${planche}`);

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const git = (...a) => execFileSync('git', ['-C', clone, ...a], { encoding: 'utf8' }).trim();
// L'empreinte notée dans PROVENANCE.json est celle du dernier commit du clone : les fichiers importés
// doivent être ceux de ce commit, pas une version modifiée à la main et non validée.
const modifies = git('status', '--porcelain', '--', 'hardware/n3-universal/exports');
if (modifies) arreter(`Le clone a des fichiers modifiés et non validés dans hardware/n3-universal/exports :\n${modifies}\nValide-les ou annule-les dans n3_firmwires, puis relance.`);

const dest = path.join(RACINE, 'source/n3u');
const attente = path.join(RACINE, 'source/n3u.import');
const ancienDossier = path.join(RACINE, 'source/n3u.ancien');
const ancienne = fs.existsSync(path.join(dest, 'PROVENANCE.json')) ? JSON.parse(fs.readFileSync(path.join(dest, 'PROVENANCE.json'), 'utf8')) : null;
if (glbSeulement && !ancienne) arreter('--glb-seulement demande un import complet déjà fait (source/n3u/PROVENANCE.json est absent).');

// Les etapes.json ont-ils changé depuis le dernier import ?
if (ancienne && !glbSeulement && !accepterEtapes) {
  const changes = PROFILS.filter((p) => ancienne.fichiers[`${p}/etapes.json`] !== sha(path.join(base, p, 'etapes.json')));
  if (changes.length) {
    console.warn(`etapes.json différent pour ${changes.join(', ')} : import des GLB seulement (voir l'en-tête du script).`);
    glbSeulement = true;
  }
}

// ---------- Import dans le dossier d'attente ----------
fs.rmSync(attente, { recursive: true, force: true });
fs.rmSync(ancienDossier, { recursive: true, force: true });
// GLB seulement : on part de ce qui est déjà importé et on ne remplace que les modèles et leurs boîtes.
if (glbSeulement) fs.cpSync(dest, attente, { recursive: true });
else fs.mkdirSync(attente, { recursive: true });

const empreintes = glbSeulement ? { ...ancienne.fichiers } : {};
let copies = 0;
const copier = (src, rel) => {
  const out = path.join(attente, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(src, out);
  empreintes[rel] = sha(out);
  copies++;
};

const versionOutil = JSON.parse(fs.readFileSync(path.join(RACINE, 'node_modules/@gltf-transform/core/package.json'), 'utf8')).version;
const modele3d = { depot_commit: git('rev-parse', 'HEAD'), outil: `glTF Transform ${versionOutil}, meshopt (niveau medium), sans simplification, sans fusion de nœuds`, profils: {} };
for (const p of PROFILS) {
  for (const f of fs.readdirSync(path.join(base, p)).sort()) {
    const src = path.join(base, p, f);
    if (f.endsWith('.glb')) {
      // Le site sert /modeles/n3u-<profil>.glb (eleventy.config.js) : un autre nom ne serait pas publié.
      if (f !== `n3u-${p}.glb`) arreter(`Modèle 3D inattendu : ${src} (attendu : n3u-${p}.glb). Rien n'a été importé.`);
      const rel = `${p}/${f}`;
      const sortie = path.join(attente, rel);
      fs.mkdirSync(path.dirname(sortie), { recursive: true });
      const boites = await compresserGlb(src, sortie);
      empreintes[rel] = sha(sortie);
      copies++;
      // Boîtes englobantes des pièces (dérivées du GLB d'origine) : voir lib/explorer.mjs.
      const relBoites = rel.replace(/\.glb$/, '.boites.json');
      fs.writeFileSync(path.join(attente, relBoites), JSON.stringify(boites) + '\n');
      empreintes[relBoites] = sha(path.join(attente, relBoites));
      copies++;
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
// Elle suit les étapes : en mode « GLB seulement », elle reste celle du commit noté dans PROVENANCE.json.
if (!glbSeulement) copier(planche, 'couleurs-resistances.svg');
// Les portraits d'Olu viennent des Docs des guides (src/assets/img/olu/), pas des poses du dépôt.

const provenance = glbSeulement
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
fs.writeFileSync(path.join(attente, 'PROVENANCE.json'), JSON.stringify(provenance, null, 2) + '\n');

// ---------- Échange : l'ancien dossier n'est retiré qu'une fois le nouveau en place ----------
if (fs.existsSync(dest)) fs.renameSync(dest, ancienDossier);
fs.renameSync(attente, dest);
fs.rmSync(ancienDossier, { recursive: true, force: true });

console.log(
  glbSeulement
    ? `Modèles 3D refaits depuis ${modele3d.depot_commit.slice(0, 7)} (${copies} fichiers) ; étapes, images et planche inchangées (commit ${provenance.commit.slice(0, 7)}).`
    : `${copies} fichiers importés depuis ${provenance.commit.slice(0, 7)}.`,
);
console.log('Ensuite : npm run build && npm run pdf && npm run verifier (les empreintes de PROVENANCE.json sont contrôlées).');
