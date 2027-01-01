import fs from 'node:fs';
import { charger } from '../../lib/modele.mjs';
import { rendreLigne, rendreLigneBrut } from '../../lib/rendu.mjs';
import { lireFiches, indexer, urlFiche, piecesAlim, roleAffiche } from '../../lib/fiches.mjs';
import { valeurLisible } from '../../lib/tolerances.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
// Embase de cavalier (JP1 à JP22) : ces pièces ont aussi leur plan à plat, /cavaliers/<profil>/.
const estCavalier = (ref) => /^JP\d+$/.test(ref);

// Données du mode Explorer : pour chaque profil, les pièces, les étapes et la position de chaque pièce
// sur la carte, lue dans le GLB compressé. Valeur lisible, rôle et drapeau « alimentation » sont calculés
// par les mêmes fonctions que pour le mode Souder et les fiches (lib/fiches.mjs, lib/tolerances.mjs).
export default function () {
  const m = charger();
  const index = indexer(lireFiches().variantes);
  // Empreintes des fichiers importés : le début de celle du GLB suffixe son adresse (voir « glb » plus bas).
  const empreintes = JSON.parse(fs.readFileSync(new URL('../../source/n3u/PROVENANCE.json', import.meta.url), 'utf8')).fichiers;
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
        ...(estCavalier(x.ref) ? { c: true } : {}),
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
      // Le GLB reste un jour en cache sous un nom fixe, la page (et ses positions de pièces) jamais : le début
      // de l'empreinte dans l'adresse fait recharger le modèle dès qu'il est réimporté.
      glb: `/modeles/n3u-${p.id}.glb?v=${empreintes[`${p.id}/n3u-${p.id}.glb`].slice(0, 8)}`,
      pieces,
      etapes: p.etapes.map((e) => ({ n: e.n, titre: e.titre, refs: e.refs.filter((r) => r in pieces) })),
      // Entrées dont le caractère « alimentation » dépend du réglage de départ du mode Souder (J1, J2 sur les
      // profils qui posent la question « Par où arrive le 5 V ? »).
      entrees: [...new Set((p.entree?.options || []).flatMap((o) => o.alim || []))].filter((r) => r in pieces),
      nbPolarisees: refs.filter((r) => pieces[r].p).length,
      nbAlim: refs.filter((r) => pieces[r].a).length,
      nbCavaliers: refs.filter((r) => pieces[r].c).length,
    };
  });
  // etiqueter : pour le gabarit, un texte court avec ses étiquettes de preuve ([estimé]…) en pastille, sans lien
  // de glossaire (la tolérance s'affiche dans un bouton). explorer.js fait la même chose pour la pièce choisie.
  return { profils, etiqueter: rendreLigneBrut };
}
