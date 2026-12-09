// Outils du mode Explorer (3D) : compression des modèles GLB et lecture de leur en-tête.
// Utilisé par scripts/importer-n3u.mjs (compression), par le contrôle de la CI et par les tests.
import fs from 'node:fs';
import path from 'node:path';

/** Plafond de taille d'un GLB compressé versionné dans le dépôt (octets). Mesuré : ≈ 3,2 Mo. */
export const PLAFOND_GLB_OCTETS = 4 * 1024 * 1024;
/** Plafond du poids transféré (gzip) d'un GLB compressé, cible J0 ≈ 0,5 Mo [estimé] → 0,7 Mo. */
export const PLAFOND_GLB_GZIP_OCTETS = 700 * 1024;

/** Lit l'en-tête JSON d'un GLB (sans rien décoder du reste). */
export function lireEnteteGlb(tampon) {
  if (tampon.readUInt32LE(0) !== 0x46546c67) throw new Error('pas un fichier GLB (signature « glTF » absente)');
  const longueur = tampon.readUInt32LE(12);
  if (tampon.readUInt32LE(16) !== 0x4e4f534a) throw new Error('GLB : premier bloc non JSON');
  return JSON.parse(tampon.subarray(20, 20 + longueur).toString('utf8'));
}

/** Noms des nœuds d'un GLB (les références R12, D5… y sont des nœuds nommés). */
export function nomsDesNoeuds(entete) {
  return new Set((entete.nodes || []).map((n) => n.name).filter(Boolean));
}

/**
 * Compression meshopt SANS simplification et SANS fusion de nœuds : chaque référence reste un
 * nœud nommé. Mesure aussi, sur le GLB d'origine, la boîte englobante de chaque pièce nommée
 * (centre et taille en mètres, repère du modèle) : elle sert à viser une pièce et à poser son
 * étiquette au bon endroit, car l'origine d'un nœud est un repère du boîtier, pas son centre.
 * Les dépendances lourdes ne sont chargées que lors d'un import.
 */
export async function compresserGlb(entree, sortie) {
  const [{ NodeIO }, { EXTMeshoptCompression, KHRMeshQuantization }, { meshopt, getBounds }, { MeshoptEncoder, MeshoptDecoder }] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/extensions'),
    import('@gltf-transform/functions'),
    import('meshoptimizer'),
  ]);
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(entree);
  const boites = {};
  for (const noeud of doc.getRoot().listNodes()) {
    const nom = noeud.getName();
    if (!nom || nom.startsWith('=>')) continue;
    const { min, max } = getBounds(noeud);
    const b = boites[nom] || { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    boites[nom] = { min: b.min.map((v, i) => Math.min(v, min[i])), max: b.max.map((v, i) => Math.max(v, max[i])) };
  }
  const arrondi = (v) => Math.round(v * 1e5) / 1e5;
  const resume = {};
  for (const [nom, b] of Object.entries(boites)) {
    if (!b.min.every(Number.isFinite)) continue; // nœud sans géométrie
    resume[nom] = { centre: b.min.map((v, i) => arrondi((v + b.max[i]) / 2)), taille: b.min.map((v, i) => arrondi(b.max[i] - v)) };
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  await io.write(sortie, doc);
  return resume;
}
