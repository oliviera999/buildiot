import fs from 'node:fs';
import path from 'node:path';
import { charger } from '../../lib/modele.mjs';
import { cavaliers } from '../../lib/cavaliers.mjs';
import { lireEnteteGlb } from '../../lib/explorer.mjs';
import { rendre, rendreLigne } from '../../lib/rendu.mjs';
import { lireFiches, indexer, urlFiche } from '../../lib/fiches.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const liste = (refs) => (refs.length > 1 ? `${refs.slice(0, -1).join(', ')} et ${refs.at(-1)}` : refs.join(''));

/** Lit les fichiers d'un profil (données de la carte, boîtes, en-tête du modèle 3D). */
export function sources(profils, racine = process.cwd()) {
  const out = {};
  for (const id of profils) {
    const dossier = path.join(racine, 'source/n3u', id);
    const glb = path.join(dossier, `n3u-${id}.glb`);
    out[id] = {
      etapes: JSON.parse(fs.readFileSync(path.join(dossier, 'etapes.json'), 'utf8')),
      boites: JSON.parse(fs.readFileSync(path.join(dossier, `n3u-${id}.boites.json`), 'utf8')),
      glb: fs.existsSync(glb) ? lireEnteteGlb(fs.readFileSync(glb)) : null,
    };
  }
  return out;
}

/** Image du profil (PNG importé) : adresses WebP et hauteur pour 1600 px de large. */
function image(profil, nom) {
  const f = path.resolve(`source/n3u/${profil}/${nom}.png`);
  if (!fs.existsSync(f)) return null;
  const b = fs.readFileSync(f);
  return { base: `/img/${profil}/${nom}`, hauteur: Math.round((1600 * b.readUInt32BE(20)) / b.readUInt32BE(16)) };
}

// Données des pages /cavaliers/ : lib/cavaliers.mjs fait le calcul, ici on lit les fichiers et on rend les textes.
export default function () {
  const m = charger();
  const c = cavaliers(m, sources(m.profils.map((p) => p.id)));
  const fiches = indexer(lireFiches().variantes);
  const profils = c.profils.map((p) => {
    const modele = m.profils.find((x) => x.id === p.id);
    const poses = p.cavaliers.filter((x) => x.etat === 'pose').map((x) => x.ref);
    const etape8 = modele.etapes.find((e) => e.n === p.etapeCapuchons);
    return {
      ...p,
      resume: modele.resume,
      ouvertureId: modele.ouverture?.id || '',
      etapeId: etape8?.sectionId || '',
      cavaliers: p.cavaliers.map((x) => ({
        ...x,
        h: {
          position: rendreLigne(x.position),
          complement: rendreLigne(x.complement),
          pourquoi: rendreLigne(majuscule(x.pourquoi)),
          // « Touche à l'alimentation » est dit par l'étiquette de la ligne : on ne l'écrit pas deux fois.
          role: rendreLigne(majuscule((x.role || x.roleTechnique).replace(/\s*Touche à l'alimentation\.?\s*$/, ''))),
        },
        comme: liste(x.groupe),
        fiche: fiches.has(`${p.id}/${x.ref}`) ? urlFiche(p.id, x.ref) : '',
        nom: `${x.ref} : ${x.etat === 'pose' ? `capuchon en ${x.donnee}` : x.etat === 'libre' ? 'sans capuchon' : 'à décider, voir le tableau'}`,
      })),
      h: { intro: rendre(p.guide.intro, p.id), notes: rendre(p.guide.notes, p.id) },
      images: [
        {
          ...image(p.id, 'carte-terminee-dessus'),
          titre: 'La carte terminée, vue de dessus',
          alt: `Carte ${p.nom} terminée, vue de dessus. Les capuchons posés sont dessinés en bleu : ${liste(poses)}. Les autres embases restent sans capuchon.`,
        },
        etape8?.image && {
          ...image(p.id, etape8.image.replace(/\.png$/, '')),
          titre: `L'image de l'étape ${etape8.n} du guide`,
          alt: `Étape ${etape8.n} du guide ${p.nom} : chaque capuchon posé est dessiné en bleu, avec son nom et sa position écrits dessous (${p.cavaliers.filter((x) => x.etat === 'pose').map((x) => `${x.ref} ${x.donnee}`).join(', ')}).`,
        },
      ].filter((i) => i && i.base),
    };
  });
  return {
    profils,
    rappel: c.rappel && { html: rendre(c.rappel.md), sectionId: c.rappel.section.id, titre: c.rappel.section.titre },
    regleUsb: c.regleUsb && { html: rendre(c.regleUsb.md), sectionId: c.regleUsb.section.id, titre: c.regleUsb.section.titre },
  };
}
