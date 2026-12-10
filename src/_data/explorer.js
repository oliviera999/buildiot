import fs from 'node:fs';
import path from 'node:path';
import { charger } from '../../lib/modele.mjs';
import { rendreLigne } from '../../lib/rendu.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// Données du mode Explorer : pour chaque profil, les pièces (mêmes rôles que le mode Souder),
// les étapes et la position de chaque pièce sur la carte, lue dans le GLB compressé.
export default function () {
  const m = charger();
  const profils = m.profils.map((p) => {
    // Boîtes englobantes des pièces, mesurées à l'import sur le GLB d'origine (lib/explorer.mjs).
    const boites = JSON.parse(fs.readFileSync(path.resolve(`source/n3u/${p.id}/n3u-${p.id}.boites.json`), 'utf8'));
    const pieces = {};
    for (const x of Object.values(p.pieces)) {
      pieces[x.ref] = {
        e: x.etape,
        v: x.valeur,
        r: rendreLigne(majuscule(x.role || x.roleTechnique)),
        p: x.polarise,
        s: x.sens,
        a: x.alim,
        ...(x.tol ? { t: x.tol.texte, tp: x.tol.precis } : {}),
        ...(x.alt ? { al: x.alt.texte } : {}),
        // Centre (x) et hauteur du dessus (h), en mètres dans le repère du modèle : absents
        // pour H* et TP*, qui ne sont pas dessinés dans le modèle 3D.
        ...(boites[x.ref] ? { x: boites[x.ref].centre, h: boites[x.ref].centre[1] + boites[x.ref].taille[1] / 2 } : {}),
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
