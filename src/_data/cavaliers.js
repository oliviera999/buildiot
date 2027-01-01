import fs from 'node:fs';
import path from 'node:path';
import { charger } from '../../lib/modele.mjs';
import { cavaliers, lireSources } from '../../lib/cavaliers.mjs';
import { rendre, rendreLigne } from '../../lib/rendu.mjs';
import { lireFiches, indexer, urlFiche } from '../../lib/fiches.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const liste = (refs) => (refs.length > 1 ? `${refs.slice(0, -1).join(', ')} et ${refs.at(-1)}` : refs.join(''));
const numero = (ref) => Number(ref.replace(/\D+/g, ''));

/** « JP5, JP6, JP7, JP8 » → « JP5 à JP8 » : trois références qui se suivent, ou plus, s'écrivent en plage. */
function plages(refs) {
  const out = [];
  for (let i = 0; i < refs.length; ) {
    let j = i;
    while (j + 1 < refs.length && numero(refs[j + 1]) === numero(refs[j]) + 1) j++;
    out.push(j - i >= 2 ? `${refs[i]} à ${refs[j]}` : refs.slice(i, j + 1).join(', '));
    i = j + 1;
  }
  return out.join(', ');
}

/** Pour la page imprimée : les cavaliers qui ont la même ligne du guide et le même rôle tiennent en une ligne. */
function grouper(cavaliers) {
  const groupes = new Map();
  for (const x of cavaliers) {
    const cle = [x.positionOuverture, x.role || x.roleTechnique, x.pourquoi, x.complement].join('|');
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(x);
  }
  return [...groupes.values()].map((g) => ({
    refs: plages(g.map((x) => x.ref).sort((a, b) => numero(a) - numero(b))),
    position: g.length > 1 ? rendreLigne(g[0].positionOuverture) : g[0].h.position,
    complement: g[0].h.complement,
    role: g[0].h.role,
    pourquoi: g[0].h.pourquoi,
    renvoi: g[0].renvoi,
    alim: g.some((x) => x.alim),
  }));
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
  const c = cavaliers(m, lireSources(m.profils.map((p) => p.id)));
  const fiches = indexer(lireFiches().variantes);
  const profils = c.profils.map((p) => {
    const modele = m.profils.find((x) => x.id === p.id);
    const poses = p.cavaliers.filter((x) => x.etat === 'pose').map((x) => x.ref);
    const etape8 = modele.etapes.find((e) => e.n === p.etapeCapuchons);
    const rendus = p.cavaliers.map((x) => ({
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
    }));
    return {
      ...p,
      resume: modele.resume,
      ouvertureId: modele.ouverture?.id || '',
      etapeId: etape8?.sectionId || '',
      cavaliers: rendus,
      groupes: grouper(rendus),
      aDecider: rendus.some((x) => x.etat === 'a-decider'),
      aUn: rendus.some((x) => x.plan?.un),
      autres: c.profils.filter((q) => q.id !== p.id).map((q) => ({ id: q.id, nom: q.nom })),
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
  // Vue d'ensemble (page /cavaliers/) : une ligne par cavalier, une colonne par carte.
  const toutes = [...new Set(profils.flatMap((p) => [...p.cavaliers.map((x) => x.ref), ...p.absents]))].sort((x, y) => numero(x) - numero(y));
  const jamais = toutes.filter((ref) => profils.every((p) => !p.cavaliers.some((x) => x.ref === ref)));
  const ensemble = toutes
    .filter((ref) => !jamais.includes(ref))
    .map((ref) => ({
      ref,
      cartes: profils.map((p) => {
        const x = p.cavaliers.find((k) => k.ref === ref);
        return { id: p.id, nom: p.nom, etat: x ? x.etat : 'absent', donnee: x?.donnee || '' };
      }),
    }));
  return {
    profils,
    ensemble,
    jamais: liste(jamais),
    rappel: c.rappel && { html: rendre(c.rappel.md), sectionId: c.rappel.section.id, titre: c.rappel.section.titre },
    regleUsb: c.regleUsb && { html: rendre(c.regleUsb.md), sectionId: c.regleUsb.section.id, titre: c.regleUsb.section.titre },
  };
}
