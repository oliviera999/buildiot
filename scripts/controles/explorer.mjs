// Contrôles du mode Explorer (3D), appelés par scripts/verifier.mjs.
//  - le GLB compressé de chaque profil existe et son empreinte correspond à PROVENANCE.json ;
//  - chaque référence posée (hors H* et TP*, absents du modèle 3D dès J0) est un nœud nommé du GLB ;
//  - la taille de chaque GLB reste sous un plafond (lib/explorer.mjs) ;
//  - le site publié sert model-viewer, le décodeur meshopt et les GLB, sans CDN ;
//  - dans chaque page, l'adresse du GLB porte le début de l'empreinte du fichier servi (cache), et chaque
//    cavalier (JP…) a bien sa ligne sur /cavaliers/<profil>/, où mène le lien de son panneau.
// (Que Souder et l'Explorer disent la même chose de chaque pièce est contrôlé par scripts/controles/fiches.mjs.)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { lireEnteteGlb, nomsDesNoeuds, PLAFOND_GLB_OCTETS, PLAFOND_GLB_GZIP_OCTETS } from '../../lib/explorer.mjs';

const HORS_MODELE = /^(H|TP)\d+$/;

export default function ({ modele, RACINE, SITE, err, info }) {
  const provenance = JSON.parse(readFileSync(join(RACINE, 'source/n3u/PROVENANCE.json'), 'utf8'));
  const sha = (tampon) => createHash('sha256').update(tampon).digest('hex');

  for (const p of modele.profils) {
    const rel = `${p.id}/n3u-${p.id}.glb`;
    const chemin = join(RACINE, 'source/n3u', rel);
    if (!existsSync(chemin)) { err(`explorer ${p.id} : GLB compressé absent (source/n3u/${rel})`); continue; }
    const tampon = readFileSync(chemin);

    // Empreinte : doit figurer dans PROVENANCE.json et correspondre.
    const attendu = provenance.fichiers[rel];
    if (!attendu) err(`explorer ${p.id} : ${rel} absent de PROVENANCE.json (lancer scripts/importer-n3u.mjs)`);
    else if (sha(tampon) !== attendu) err(`explorer ${p.id} : empreinte de ${rel} différente de PROVENANCE.json`);
    const trace = provenance.modele_3d?.profils?.[p.id];
    if (!trace) err(`explorer ${p.id} : provenance du modèle 3D absente (PROVENANCE.json, modele_3d)`);
    else if (trace.compresse_octets !== tampon.length) err(`explorer ${p.id} : taille du GLB différente de PROVENANCE.json`);

    // Compression meshopt, sans Draco (le décodeur servi par le site est celui de meshopt).
    let entete;
    try {
      entete = lireEnteteGlb(tampon);
    } catch (e) {
      err(`explorer ${p.id} : GLB illisible (${e.message})`);
      continue;
    }
    const ext = entete.extensionsUsed || [];
    if (!ext.includes('EXT_meshopt_compression')) err(`explorer ${p.id} : GLB non compressé en meshopt`);
    if (ext.includes('KHR_draco_mesh_compression')) err(`explorer ${p.id} : GLB en Draco (décodeur non servi par le site)`);

    // Chaque référence posée est un nœud nommé du GLB.
    const noms = nomsDesNoeuds(entete);
    const manquantes = Object.keys(p.pieces).filter((r) => !HORS_MODELE.test(r) && !noms.has(r));
    if (manquantes.length) err(`explorer ${p.id} : références absentes du GLB : ${manquantes.join(', ')}`);

    // Boîtes englobantes (positionnement des étiquettes) : une par référence du modèle.
    const relBoites = `${p.id}/n3u-${p.id}.boites.json`;
    if (!existsSync(join(RACINE, 'source/n3u', relBoites))) err(`explorer ${p.id} : ${relBoites} absent`);
    else {
      const boites = JSON.parse(readFileSync(join(RACINE, 'source/n3u', relBoites), 'utf8'));
      const sans = Object.keys(p.pieces).filter((r) => !HORS_MODELE.test(r) && !boites[r]);
      if (sans.length) err(`explorer ${p.id} : pas de boîte englobante pour ${sans.join(', ')}`);
    }

    // Poids : plafond sur le fichier, et sur ce qui est transféré si le serveur compresse (gzip).
    const gz = gzipSync(tampon, { level: 9 }).length;
    if (tampon.length > PLAFOND_GLB_OCTETS) err(`explorer ${p.id} : GLB de ${(tampon.length / 1048576).toFixed(2)} Mo, plafond ${(PLAFOND_GLB_OCTETS / 1048576).toFixed(0)} Mo`);
    if (gz > PLAFOND_GLB_GZIP_OCTETS) err(`explorer ${p.id} : GLB de ${(gz / 1048576).toFixed(2)} Mo en gzip, plafond ${(PLAFOND_GLB_GZIP_OCTETS / 1048576).toFixed(2)} Mo`);
    info(`explorer ${p.id} : GLB ${(tampon.length / 1048576).toFixed(2)} Mo (${(gz / 1048576).toFixed(2)} Mo en gzip) [mesuré], ${noms.size} noms de nœuds, ${Object.keys(p.pieces).filter((r) => !HORS_MODELE.test(r)).length} références vérifiées`);
  }

  // ---------- Site construit ----------
  if (!existsSync(SITE)) return;
  for (const f of ['js/model-viewer.min.js', 'js/meshopt_decoder.js', 'js/explorer.js', 'css/explorer.css', 'explorer/index.html']) {
    if (!existsSync(join(SITE, f))) err(`explorer : /${f} absent du site construit`);
  }
  for (const p of modele.profils) {
    const sortie = join(SITE, 'modeles', `n3u-${p.id}.glb`);
    const source = join(RACINE, 'source/n3u', p.id, `n3u-${p.id}.glb`);
    if (!existsSync(sortie)) err(`explorer : /modeles/n3u-${p.id}.glb absent du site construit`);
    else if (existsSync(source) && statSync(sortie).size !== statSync(source).size) err(`explorer : /modeles/n3u-${p.id}.glb différent du GLB importé`);
    const page = join(SITE, 'explorer', p.id, 'index.html');
    if (!existsSync(page)) { err(`explorer : page /explorer/${p.id}/ absente`); continue; }
    const brut = readFileSync(page, 'utf8').match(/<script type="application\/json" id="donnees-explorer">([\s\S]*?)<\/script>/);
    if (!brut) { err(`explorer : /explorer/${p.id}/ sans données embarquées`); continue; }
    const donnees = JSON.parse(brut[1]);
    // Cache : l'adresse du GLB change dès que le fichier change (le GLB reste un jour en cache, la page non).
    if (existsSync(sortie)) {
      const attendue = `/modeles/n3u-${p.id}.glb?v=${sha(readFileSync(sortie)).slice(0, 8)}`;
      if (donnees.glb !== attendue) err(`explorer ${p.id} : adresse du GLB « ${donnees.glb} », attendue « ${attendue} » (début de l'empreinte du fichier servi)`);
    }
    // Cavaliers : le lien « Sa position sur le plan des cavaliers » mène à une ligne qui existe.
    const cavaliers = Object.keys(donnees.pieces).filter((r) => donnees.pieces[r].c);
    if (donnees.nbCavaliers !== cavaliers.length) err(`explorer ${p.id} : ${donnees.nbCavaliers} cavaliers annoncés, ${cavaliers.length} dans les pièces`);
    const plan = join(SITE, 'cavaliers', p.id, 'index.html');
    const htmlPlan = existsSync(plan) ? readFileSync(plan, 'utf8') : '';
    if (!htmlPlan) err(`explorer ${p.id} : page /cavaliers/${p.id}/ absente (l'Explorer y renvoie)`);
    else for (const r of cavaliers) if (!htmlPlan.includes(`id="cav-${r}"`)) err(`explorer ${p.id} : ${r} sans ligne « cav-${r} » sur /cavaliers/${p.id}/`);
  }
  // Pas de CDN : le script de la page n'appelle que des adresses du site, et règle le décodeur meshopt.
  const js = existsSync(join(SITE, 'js/explorer.js')) ? readFileSync(join(SITE, 'js/explorer.js'), 'utf8') : '';
  if (/https?:\/\//.test(js)) err('explorer : js/explorer.js contient une adresse externe (CDN interdit)');
  if (!/meshoptDecoderLocation\s*=\s*'\/js\/meshopt_decoder\.js'/.test(js)) err('explorer : js/explorer.js ne règle pas le décodeur meshopt local (model-viewer irait sur un CDN)');
  info('explorer : model-viewer contient des adresses de décodeurs Draco/KTX2 (gstatic) qu\'il n\'utilise que pour des modèles Draco/KTX2 ; nos GLB sont en meshopt et la CSP les bloquerait (pas de CDN effectif).');
}
