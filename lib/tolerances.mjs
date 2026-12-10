// Tolérances des résistances et des condensateurs : mise en forme des champs `classe`, `plage`,
// `plage_condition`, `plage_tag` et `bagues` que n3_firmwires écrit dans etapes.json
// (source unique : hardware/n3-universal/generator/tolerances.py, copiée par scripts/importer-n3u.mjs).
//
// Deux classes : PRÉCIS (la valeur, ou un rapport entre deux résistances, fixe une mesure ou une
// tension : on ne la change pas) et TOLÉRANT (une plage de valeurs voisines fait le même travail).
// Chaque plage porte une étiquette de preuve ([estimé], [simulé], [calculé]…) : on la montre toujours.

/** « 4,7k » → « 4,7 kΩ » ; « 100k ±1 % » → « 100 kΩ ±1 % ». */
const kilo = (s) => s.replace(/(\d[\d,]*)k\b/g, '$1 kΩ');

/** Plage telle qu'on l'écrit dans un texte : « 4,7k–22k » → « 4,7–22 kΩ ». */
export function plageTexte(s) {
  let t = String(s || '');
  t = t.replace(/(\d[\d,]*)k–(\d[\d,]*)k\b/g, '$1–$2 kΩ');
  t = t.replace(/(\d[\d,]*) Ω–(\d[\d,]*)k\b/g, '$1 Ω–$2 kΩ');
  t = kilo(t);
  return t.replace(/ \((pas [^)]*)\)/, ', $1');
}

/** Condition de la plage : « JP12 en 2-3 » → « quand JP12 est en 2-3 ». */
export function conditionTexte(c) {
  if (!c) return '';
  return kilo(c).replace(/^(JP\d+) en ([\d-]+)$/, 'quand $1 est en $2');
}

/**
 * « tolérant : 330–560 Ω, jamais ≥ 1 kΩ [estimé] » : le texte mis entre parenthèses à côté de la
 * valeur. Pour un condensateur, seules les conditions « ne pas… » et « jamais… » s'ajoutent (la
 * tension, le diamètre et le pas sont dans la fiche).
 */
export function tolerance(piece) {
  if (!piece || !piece.classe) return null;
  const resistance = /^R\d/.test(piece.ref);
  const cond = piece.plageCondition || '';
  const utile = resistance || /^(ne pas|jamais)/.test(cond) ? conditionTexte(cond) : '';
  const classe = piece.classe === 'PRÉCIS' ? 'précis' : 'tolérant';
  return {
    classe,
    precis: piece.classe === 'PRÉCIS',
    plage: plageTexte(piece.plage),
    condition: utile,
    tag: piece.plageTag || '',
    texte: `${classe} : ${plageTexte(piece.plage)}${utile ? `, ${utile}` : ''} ${piece.plageTag || ''}`.trim(),
  };
}

// --- Bagues de couleur (CEI 60062) : 5 bagues à 1 % pour les valeurs « précises ±1 % » -------------
const COULEUR = ['noir', 'marron', 'rouge', 'orange', 'jaune', 'vert', 'bleu', 'violet', 'gris', 'blanc'];
const MULT = { '-1': 'or', '-2': 'argent' };

/** « 100k », « 4.7k », « 470 », « 18k » → ohms (nombre), ou null. */
export function ohmsDe(valeur) {
  const m = String(valeur).trim().match(/^(\d+(?:[.,]\d+)?)([kKM]?)$/);
  if (!m) return null;
  return Number(m[1].replace(',', '.')) * ({ k: 1e3, K: 1e3, M: 1e6 }[m[2]] || 1);
}

/** Cinq bagues à 1 % : trois chiffres, multiplicateur, bague marron (1 %). */
export function bagues1pc(valeur) {
  const ohms = ohmsDe(valeur);
  if (!ohms) return null;
  let exp = Math.floor(Math.log10(ohms)) - 2;
  let mant = Math.round(ohms / 10 ** exp);
  if (mant >= 1000) { mant = Math.round(mant / 10); exp += 1; }
  if (exp < -2) return null;
  const chiffres = String(mant).padStart(3, '0').split('').map((c) => COULEUR[Number(c)]);
  return [...chiffres, COULEUR[exp] || MULT[String(exp)], 'marron'].join('-');
}

/** La plage demande-t-elle une résistance à 1 % ? (« ±1 % ») */
export const veutUnPourcent = (piece) => /±\s?1 %/.test(piece?.plage || '');
