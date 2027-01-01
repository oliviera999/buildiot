// Données du glossaire pour les gabarits : entrées rendues en HTML, JSON lu par glossaire.js,
// et index des références de la carte (généré depuis les données importées, jamais saisi à la main).
import { lireGlossaire, lienGlossaire, RUBRIQUES, LIEN_EXPLICITE } from '../../lib/glossaire.mjs';
import { rendreBrut, rendreLigneBrut as rendreLigne } from '../../lib/rendu.mjs';
import { charger } from '../../lib/modele.mjs';
import { lireFiches, indexer, urlFiche } from '../../lib/fiches.mjs';

const ORDRE_PREFIXES = ['R', 'C', 'D', 'LED', 'Q', 'U', 'J', 'JP', 'TP', 'H', 'A'];

// Synonymes à afficher après le titre : ceux que le titre ne porte pas déjà
// (« cavalier (capuchon, jumper) » : inutile de répéter « capuchon » et « jumper »).
const mots = (t) => ` ${String(t).toLowerCase().replace(/[^\p{L}\p{N}+_]+/gu, ' ').trim()} `;
const horsTitre = (e) => e.aussi.filter((a) => !mots(e.terme).includes(mots(a)));

export default function () {
  const { entrees, problemes } = lireGlossaire();
  if (problemes.length) throw new Error(`glossaire : ${problemes.join(' ; ')}`);
  const parId = Object.fromEntries(entrees.map((e) => [e.id, e]));
  const lien = (id, texte) => lienGlossaire(id, texte || parId[id].terme);
  const liens = (html) => html.replace(LIEN_EXPLICITE, (_, id, t) => lien(id, t));

  const rendues = entrees.map((e) => ({
    ...e,
    aussiAffiche: horsTitre(e),
    h: {
      court: liens(rendreLigne(e.court)),
      pourquoi: e.pourquoi ? liens(rendreBrut(e.pourquoi)) : '',
      plus: e.plus ? liens(rendreBrut(e.plus)) : '',
      confondre: e.confondre ? liens(rendreLigne(e.confondre)) : '',
      source: rendreLigne(e.source),
    },
    voirListe: e.voir.map((v) => ({ id: v, terme: parId[v].terme })),
    rubriqueTitre: RUBRIQUES.find((r) => r.id === e.rubrique)?.titre || e.rubrique,
  }));

  // Petit objet lu par le navigateur : pas de champ inutile.
  const json = {};
  for (const e of rendues) {
    json[e.id] = { t: e.terme, r: e.rubriqueTitre, c: e.h.court, v: e.voirListe.map((x) => [x.id, x.terme]) };
    if (e.aussiAffiche.length) json[e.id].a = e.aussiAffiche;
    if (e.h.pourquoi) json[e.id].p = e.h.pourquoi;
    if (e.h.plus) json[e.id].m = e.h.plus;
    if (e.h.confondre) json[e.id].x = e.h.confondre;
  }

  // Index des références : une ligne par référence, avec la valeur et la fiche sur chaque profil.
  const m = charger();
  const fiches = indexer(lireFiches().variantes);
  const refs = new Map();
  for (const p of m.profils) {
    for (const x of Object.values(p.pieces)) {
      if (!refs.has(x.ref)) refs.set(x.ref, { ref: x.ref, prefixe: x.ref.match(/^[A-Z]+/)[0], profils: [] });
      refs.get(x.ref).profils.push({ id: p.id, nom: p.nom, valeur: x.valeurLisible || x.valeur, url: fiches.has(`${p.id}/${x.ref}`) ? urlFiche(p.id, x.ref) : '' });
    }
  }
  const index = [...refs.values()].sort(
    (a, b) =>
      ORDRE_PREFIXES.indexOf(a.prefixe) - ORDRE_PREFIXES.indexOf(b.prefixe) ||
      a.ref.localeCompare(b.ref, 'fr', { numeric: true }),
  );

  return {
    entrees: rendues,
    rubriques: RUBRIQUES.map((r) => ({ ...r, entrees: rendues.filter((e) => e.rubrique === r.id) })).filter((r) => r.entrees.length),
    json,
    index,
    nbEntrees: rendues.length,
  };
}
