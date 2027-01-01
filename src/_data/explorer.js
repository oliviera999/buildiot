import fs from 'node:fs';
import { charger } from '../../lib/modele.mjs';
import { rendreLigne } from '../../lib/rendu.mjs';
import { lireFiches, indexer, urlFiche, piecesAlim, roleAffiche } from '../../lib/fiches.mjs';
import { valeurLisible } from '../../lib/tolerances.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// Données du mode Explorer : pour chaque profil, les pièces, les étapes et la position de chaque pièce
// sur la carte, lue dans le GLB compressé. Valeur lisible, rôle et drapeau « alimentation » sont calculés
// par les mêmes fonctions que pour le mode Souder et les fiches (lib/fiches.mjs, lib/tolerances.mjs).
export default function () {
  const m = charger();
  const index = indexer(lireFiches().variantes);
  const profils = m.profils.map((p) => {
    // Boîtes englobantes des pièces, mesurées à l'import sur le GLB d'origine (lib/explorer.mjs).
    const boites = JSON.parse(fs.readFileSync(new URL(`../../source/n3u/${p.id}/n3u-${p.id}.boites.json`, import.meta.url), 'utf8'));
    const alims = piecesAlim(p);
    const pieces = {};
    for (const x of Object.values(p.pieces)) {
      const variante = index.get(`${p.id}/${x.ref}`);
      pieces[x.ref] = {
        e: x.etape,
        v: valeurLisible(x.ref, x.valeur),
        r: rendreLigne(majuscule(roleAffiche(x, variante))),
        p: x.polarise,
        s: x.sens,
        a: alims.has(x.ref),
        ...(x.tol ? { t: x.tol.texte, tp: x.tol.precis } : {}),
        ...(x.alt ? { al: x.alt.texte } : {}),
        // f : adresse de la fiche de la pièce, quand elle existe (comme dans les données de Souder).
        ...(variante ? { f: urlFiche(p.id, x.ref) } : {}),
        // Boîte englobante de la pièce, en mètres dans le repère du modèle : centre (x) et taille (b), dans
        // l'ordre largeur, hauteur, profondeur. Absents pour H* et TP*, qui ne sont pas dessinés dans le modèle 3D.
        ...(boites[x.ref] ? { x: boites[x.ref].centre, b: boites[x.ref].taille } : {}),
      };
    }
    const refs = Object.keys(pieces);
    return {
      id: p.id,
      nom: p.nom,
      resume: p.resume,
      quantite: p.quantite,
      glb: `/modeles/n3u-${p.id}.glb`,
      pieces,
      etapes: p.etapes.map((e) => ({ n: e.n, titre: e.titre, refs: e.refs.filter((r) => r in pieces) })),
      nbPolarisees: refs.filter((r) => pieces[r].p).length,
      nbAlim: refs.filter((r) => pieces[r].a).length,
    };
  });
  return { profils };
}
