// Tolérances des résistances et des condensateurs : mise en forme des champs `classe`, `plage`,
// `plage_condition`, `plage_tag` et `bagues` que n3_firmwires écrit dans etapes.json
// (source unique : hardware/n3-universal/generator/tolerances.py, copiée par scripts/importer-n3u.mjs).
//
// Deux classes : PRÉCIS (la valeur, ou un rapport entre deux résistances, fixe une mesure ou une
// tension : on ne la change pas) et TOLÉRANT (une plage de valeurs voisines fait le même travail).
// Chaque plage porte une étiquette de preuve ([estimé], [simulé], [calculé]…) : on la montre toujours.
//
// Les alternatives des autres pièces (diodes, transistors, connecteurs…) sont écrites dans
// data/alternatives.yml.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLASSES = ['PRÉCIS', 'TOLÉRANT'];
/** Une étiquette de preuve seule : « [estimé] », « [à vérifier sur la carte] ». */
const ETIQUETTE = /^\[(?:mesuré|simulé|estimé|calculé|à vérifier)[^\]]*\]$/;

/** « 4,7k » → « 4,7 kΩ » ; « 1M » → « 1 MΩ » ; « 100k ±1 % » → « 100 kΩ ±1 % ». */
const kilo = (s) => s.replace(/(\d[\d,]*)([kM])\b/g, '$1 $2Ω');

/** Plage telle qu'on l'écrit dans un texte : « 4,7k–22k » → « 4,7–22 kΩ » ; « 100k–1M » → « 100 kΩ–1 MΩ ». */
export function plageTexte(s) {
  let t = String(s || '');
  // Même unité des deux côtés : on ne l'écrit qu'une fois.
  t = t.replace(/(\d[\d,]*)([kM])–(\d[\d,]*)\2\b/g, '$1–$3 $2Ω');
  // Nombre nu puis kilo ou méga (« 470–1k ») : le premier est en ohms.
  t = t.replace(/(?<![\d,])(\d[\d,]*)–(\d[\d,]*)([kM])\b/g, '$1 Ω–$2 $3Ω');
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
  // Classe inconnue ou plage vide : on n'affiche rien plutôt que de deviner (defautTolerance le signale).
  if (!piece || !CLASSES.includes(piece.classe) || !piece.plage) return null;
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

const MULTIPLE = { k: 1e3, K: 1e3, M: 1e6, R: 1, '': 1 };
const nombre = (t) => Number(t.replace(',', '.'));

/** « 100k », « 4.7k », « 470 », « 1M », « 4k7 », « 470R », « 4,7 kΩ » → ohms (nombre), ou null. */
export function ohmsDe(valeur) {
  const v = String(valeur ?? '').trim();
  const m = v.match(/^(\d+(?:[.,]\d+)?)\s?([kKMR]?)\s?Ω?$/);
  if (m) return nombre(m[1]) * MULTIPLE[m[2]];
  const milieu = v.match(/^(\d+)([kKMR])(\d+)$/); // « 4k7 » : le préfixe tient lieu de virgule
  return milieu ? nombre(`${milieu[1]}.${milieu[3]}`) * MULTIPLE[milieu[2]] : null;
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

// --- Valeurs lisibles et alternatives -----------------------------------------------------------
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const E6 = [10, 15, 22, 33, 47, 68];

/** Arrondi à trois chiffres significatifs (assez pour toutes les séries de valeurs, E6 à E96). */
const sig = (x) => Number(x.toPrecision(3));
/** Nombre → texte français sans zéros inutiles : 4.7 → « 4,7 ». */
const nb = (x) => String(sig(x)).replace('.', ',');

// L'unité se choisit après l'arrondi : 999 999 Ω s'écrit « 1 MΩ », pas « 1000 kΩ ».
export function fmtOhms(v) {
  const x = sig(v);
  if (x >= 1e6) return `${nb(x / 1e6)} MΩ`;
  if (x >= 1e3) return `${nb(x / 1e3)} kΩ`;
  return `${nb(x)} Ω`;
}
export function fmtFarads(v) {
  const x = sig(v);
  if (x < 1e-9) return `${nb(x * 1e12)} pF`;
  if (x < 1e-6) return `${nb(x * 1e9)} nF`;
  return `${nb(x * 1e6)} µF`;
}

const SOUS_MULTIPLE = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, μ: 1e-6 }; // µ (micro) et μ (mu grec)

/** Farads d'une valeur de données : « 100n » → 1e-7, « 1000u/16V » → 1e-3, « 22p », « 100 nF », ou null. */
export function faradsDe(valeur) {
  const m = String(valeur ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s?([pnuµμ])/);
  return m ? nombre(m[1]) * SOUS_MULTIPLE[m[2]] : null;
}

/**
 * « 470 » → « 470 Ω », « 4.7k » → « 4,7 kΩ », « 1000u/16V » → « 1000 µF / 16 V », « 100n » → « 100 nF ».
 * Les autres pièces gardent le libellé des données. Une valeur absente donne un texte vide.
 */
export function valeurLisible(ref, valeur) {
  const brut = String(valeur ?? '');
  if (/^R\d/.test(ref)) {
    const o = ohmsDe(brut);
    return o == null ? brut : fmtOhms(o);
  }
  if (/^C\d/.test(ref)) {
    const f = faradsDe(brut);
    const tension = brut.match(/\/\s?(\d+(?:[.,]\d+)?)\s?V/);
    return f == null ? brut : `${fmtFarads(f)}${tension ? ` / ${tension[1].replace('.', ',')} V` : ''}`;
  }
  return brut;
}

const UNITES = { Ω: 1, kΩ: 1e3, MΩ: 1e6 };
const UNITES_FARADS = { pF: 1e-12, nF: 1e-9, µF: 1e-6 };

/**
 * « 4,7k–22k », « 470 Ω–2,2k », « 100k–1M », « 47 nF–1 µF », « 22–100 pF » → bornes en unité de base
 * (ohms ou farads), ou null si la plage ne se lit pas (pas deux bornes, borne nulle, bornes inversées).
 */
export function bornes(plage, farads) {
  const seule = plageTexte(plage).split(', ')[0].replace(/μ/g, 'µ');
  const morceaux = seule.split('–');
  if (morceaux.length !== 2) return null;
  const u = farads ? UNITES_FARADS : UNITES;
  const lu = (s, defaut) => {
    const m = s.trim().match(/^(\d+(?:,\d+)?)\s*(pF|nF|µF|Ω|kΩ|MΩ)?$/);
    const unite = m && (m[2] || defaut);
    return unite && u[unite] ? nombre(m[1]) * u[unite] : null;
  };
  const uniteB = morceaux[1].trim().match(/(pF|nF|µF|Ω|kΩ|MΩ)$/)?.[1];
  const hi = lu(morceaux[1], uniteB);
  const lo = lu(morceaux[0], uniteB);
  return lo && hi && lo < hi ? { lo, hi } : null;
}

/**
 * Défaut de forme des champs de tolérance d'une pièce (texte pour le contrôle), ou '' si tout se lit.
 * Une résistance ou un condensateur a une valeur lisible, une classe connue, une plage lisible (deux
 * bornes qui encadrent la valeur posée, « toute valeur… », une valeur seule ou un « rapport… ») et une
 * étiquette de preuve. Les autres pièces n'ont pas de tolérance : rien à contrôler.
 */
export function defautTolerance(piece) {
  const resistance = /^R\d/.test(piece.ref);
  const condensateur = /^C\d/.test(piece.ref);
  if (!resistance && !condensateur && !piece.classe) return '';
  const nominal = resistance ? ohmsDe(piece.valeur) : condensateur ? faradsDe(piece.valeur) : null;
  if (nominal == null || !(nominal > 0)) return `valeur « ${piece.valeur} » illisible`;
  if (!piece.classe) return 'classe absente (PRÉCIS ou TOLÉRANT attendu)';
  if (!CLASSES.includes(piece.classe)) return `classe « ${piece.classe} » inconnue (PRÉCIS ou TOLÉRANT attendu)`;
  if (!piece.plage) return 'plage vide';
  if (!ETIQUETTE.test(piece.plageTag || '')) return `étiquette de preuve « ${piece.plageTag || ''} » absente ou inconnue`;
  const egal = (a, b) => Math.abs(a - b) <= b * 1e-6;
  if (piece.classe === 'TOLÉRANT') {
    if (/^toute valeur/.test(piece.plage)) return '';
    const lim = bornes(piece.plage, condensateur);
    if (!lim) return `plage « ${piece.plage} » illisible`;
    if (nominal < lim.lo * (1 - 1e-6) || nominal > lim.hi * (1 + 1e-6)) return `valeur posée « ${piece.valeur} » hors de la plage « ${piece.plage} »`;
    return '';
  }
  if (/^rapport /.test(piece.plage)) return '';
  // Valeur seule : « 10k », « 100 µF », « 100k ±1 % conseillé », « 2k (pas 2,2k) ».
  const m = plageTexte(piece.plage).replace(/μ/g, 'µ').match(/^(\d+(?:,\d+)?) (pF|nF|µF|Ω|kΩ|MΩ)(?: ±\d+ %(?: conseillé)?)?(?:, pas .+)?$/);
  const unite = m && (condensateur ? UNITES_FARADS : UNITES)[m[2]];
  if (!unite) return `plage « ${piece.plage} » : ni une valeur seule, ni un rapport`;
  if (!egal(nombre(m[1]) * unite, nominal)) return `plage « ${piece.plage} » différente de la valeur posée « ${piece.valeur} »`;
  return '';
}

const NIVEAU = { bonne: 'bonne', correcte: 'correcte', limite: 'limite' };

// --- Alternatives des autres composants (diodes, transistors, régulateur, LED, connecteurs, DevKit) --
// Textes : data/alternatives.yml (forme décrite en tête du fichier).
export const FICHIER_ALTERNATIVES = path.join(RACINE, 'data', 'alternatives.yml');
const NIVEAUX_PIECES = ['bonne', 'correcte', 'limite', 'à éviter'];

/**
 * Lit data/alternatives.yml. Rend { source, pieces: { valeur → { tag, liste: [{valeur, niveau, detail}],
 * note } }, debuts: { début de valeur → entrée }, problemes: [texte] } ; les problèmes de forme sont
 * rendus, pas levés (scripts/controles/fiches.mjs les signale).
 */
export function lireAlternatives(fichier = FICHIER_ALTERNATIVES) {
  const problemes = [];
  const nom = path.basename(fichier);
  let doc = {};
  try {
    doc = yaml.load(fs.readFileSync(fichier, 'utf8')) || {};
  } catch (e) {
    problemes.push(`${nom} : illisible (${e.message.split('\n')[0]})`);
  }
  const texte = (t) => (typeof t === 'string' ? t.trim() : '');
  const pieces = {};
  for (const [cle, e] of Object.entries(doc.pieces || {})) {
    const ou = `${nom} ${cle}`;
    if (!e || typeof e !== 'object') { problemes.push(`${ou} : entrée vide`); continue; }
    for (const k of Object.keys(e)) if (!['etiquette', 'liste', 'note'].includes(k)) problemes.push(`${ou} : champ inconnu « ${k} »`);
    if (!ETIQUETTE.test(texte(e.etiquette))) problemes.push(`${ou} : étiquette de preuve « ${e.etiquette ?? ''} » absente ou inconnue`);
    const liste = [];
    for (const x of Array.isArray(e.liste) ? e.liste : []) {
      if (!texte(x?.piece)) { problemes.push(`${ou} : une ligne de la liste n'a pas de « piece »`); continue; }
      if (!NIVEAUX_PIECES.includes(x.niveau)) problemes.push(`${ou} : niveau « ${x.niveau ?? ''} » inconnu (${NIVEAUX_PIECES.join(', ')})`);
      liste.push({ valeur: texte(x.piece), niveau: texte(x.niveau), detail: texte(x.detail) });
    }
    if (!liste.length && !texte(e.note)) problemes.push(`${ou} : ni liste ni note`);
    pieces[cle] = { tag: texte(e.etiquette), liste, note: texte(e.note) };
  }
  const debuts = {};
  for (const [debut, cle] of Object.entries(doc.debuts || {})) {
    if (pieces[cle]) debuts[debut] = pieces[cle];
    else problemes.push(`${nom} debuts « ${debut} » : pièce « ${cle} » absente de « pieces »`);
  }
  return { source: texte(doc.source_estime), pieces, debuts, problemes };
}

let lues = null; // lu une seule fois par build

/** Alternatives d'une pièce qui n'est ni une résistance ni un condensateur (sa valeur → data/alternatives.yml). */
function alternativesPiece(piece) {
  if (!piece) return null;
  lues ||= lireAlternatives();
  const valeur = String(piece.valeur ?? '');
  const e = lues.pieces[valeur] || Object.entries(lues.debuts).find(([debut]) => valeur.startsWith(debut))?.[1];
  if (!e || (!e.liste.length && !e.note)) return null;
  const corps = e.liste.map((x) => `${x.valeur} (${x.niveau}${x.detail ? ` : ${x.detail}` : ''})`).join(' ; ');
  // La source n'est citée que pour un repli écrit dans le dépôt de la carte ([estimé]).
  const note = [e.note, e.tag === '[estimé]' ? lues.source : ''].filter(Boolean).join(' ; ');
  return { precis: false, liste: e.liste, note, contraintes: '', tag: e.tag, texte: `${corps}${note ? ` — ${note}` : ''} ${e.tag}`.trim() };
}

/**
 * Alternatives à la valeur posée, « plus ou moins intéressantes » :
 *  - bonne : voisine de la valeur posée (un pas de la série E12, ou E6 pour un condensateur) ;
 *  - correcte : dans la plage, mais plus éloignée ;
 *  - limite : au bord de la plage (à éviter si on a mieux).
 * Valeur précise : aucune valeur voisine. Les alternatives se déduisent de la plage, donc elles en
 * portent l'étiquette de preuve.
 */
export function alternatives(piece) {
  if (!piece?.classe) return alternativesPiece(piece);
  if (!CLASSES.includes(piece.classe)) return null;
  const resistance = /^R\d/.test(piece.ref);
  const tag = piece.plageTag || '';
  const cond = piece.plageCondition || '';
  const sortie = (o) => ({ precis: piece.classe === 'PRÉCIS', liste: [], note: '', contraintes: '', tag, ...o });
  // Ni liste ni phrase : rien à afficher (jamais un bloc réduit à une étiquette).
  const fabrique = (o) => {
    if (!o.liste.length && !o.note) return null;
    const texte = o.liste.length
      ? `${o.liste.map((x) => `${x.valeur} (${x.niveau})`).join(', ')}${o.note ? ` ; ${o.note}` : ''}`
      : o.note;
    return { ...o, texte: `${texte}${tag ? ` ${tag}` : ''}`.trim() };
  };

  if (piece.classe === 'PRÉCIS') {
    const plage = plageTexte(piece.plage);
    let note = 'aucune valeur voisine : on garde la valeur posée';
    if (/^rapport/.test(plage)) note = 'aucune valeur seule : change la paire entière, en gardant le rapport indiqué';
    else if (/±\s?1 % conseillé/.test(plage)) note = 'aucune valeur voisine ; une résistance à 5 % marche aussi, avec une erreur plus grande (5 % au lieu de 1 %)';
    // « ±1 % » sans « conseillé » (R39 sur ffp5cs 12 V) : les données de la carte ne prévoient pas le 5 %.
    else if (/±\s?1 %/.test(plage)) note = 'aucune valeur voisine : garde une résistance à 1 %';
    else if (/5 % suffit/.test(cond)) note = 'aucune valeur voisine ; une résistance à 5 % suffit';
    else if (/ne pas augmenter/.test(cond)) note = 'aucune valeur plus grande ; une valeur plus petite n\'est pas simulée';
    return fabrique(sortie({ note }));
  }
  if (/^toute valeur/.test(piece.plage)) {
    return fabrique(sortie({ note: 'toute valeur convient, la pièce étant hors circuit' }));
  }

  const nominal = resistance ? ohmsDe(piece.valeur) : faradsDe(piece.valeur);
  const lim = bornes(piece.plage, !resistance);
  if (!nominal || !lim) return null;
  const serie = resistance ? E12 : E6;
  const valeurs = new Set();
  const decades = resistance ? [0, 1, 2, 3, 4, 5, 6] : [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3];
  for (const d of decades) for (const e of serie) {
    const v = e * 10 ** d / 10;
    valeurs.add(Number(v.toPrecision(6)));
  }
  const dans = [...valeurs].filter((v) => v >= lim.lo * (1 - 1e-6) && v <= lim.hi * (1 + 1e-6) && Math.abs(v - nominal) > nominal * 1e-6);
  const pas = resistance ? 1.25 : 1.55;
  const liste = dans
    .map((v) => {
      const ratio = Math.max(v / nominal, nominal / v);
      const bord = Math.abs(v - lim.lo) <= lim.lo * 1e-6 || Math.abs(v - lim.hi) <= lim.hi * 1e-6;
      return { v, ratio, niveau: ratio <= pas ? NIVEAU.bonne : bord ? NIVEAU.limite : NIVEAU.correcte };
    })
    .sort((x, y) => x.ratio - y.ratio)
    .slice(0, 5)
    .map((x) => ({ valeur: resistance ? fmtOhms(x.v) : fmtFarads(x.v), niveau: x.niveau }));
  // Contraintes physiques d'un condensateur (tension, diamètre, pas) : à respecter pour toute alternative.
  const contraintes = resistance ? '' : [plageTexte(piece.plage).split(', ').slice(1).join(', ').trim(), kilo(cond)].filter(Boolean).join(' ; ');
  const note = contraintes ? `à respecter : ${contraintes}` : '';
  return fabrique(sortie({ liste, note: liste.length ? note : `aucune autre valeur courante dans la plage${note ? ` ; ${note}` : ''}`, contraintes }));
}
