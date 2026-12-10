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

// --- Valeurs lisibles et alternatives -----------------------------------------------------------
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const E6 = [10, 15, 22, 33, 47, 68];

/** Nombre → texte français sans zéros inutiles : 4.7 → « 4,7 ». */
const nb = (x) => String(+x.toFixed(2)).replace('.', ',');

export function fmtOhms(v) {
  if (v >= 1e6) return `${nb(v / 1e6)} MΩ`;
  if (v >= 1e3) return `${nb(v / 1e3)} kΩ`;
  return `${nb(v)} Ω`;
}
export function fmtFarads(v) {
  return v < 1e-6 ? `${nb(v * 1e9)} nF` : `${nb(v * 1e6)} µF`;
}

/** Farads d'une valeur de données : « 100n » → 1e-7, « 1000u/16V » → 1e-3. */
export function faradsDe(valeur) {
  const m = String(valeur).match(/^(\d+(?:[.,]\d+)?)([pnuµ])/);
  if (!m) return null;
  return Number(m[1].replace(',', '.')) * { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6 }[m[2]];
}

/** « 470 » → « 470 Ω », « 4.7k » → « 4,7 kΩ », « 1000u/16V » → « 1000 µF / 16 V », « 100n » → « 100 nF ». */
export function valeurLisible(ref, valeur) {
  if (/^R\d/.test(ref)) {
    const o = ohmsDe(valeur);
    return o == null ? String(valeur) : fmtOhms(o);
  }
  if (/^C\d/.test(ref)) {
    const f = faradsDe(valeur);
    const tension = String(valeur).match(/\/(\d+)\s?V/);
    return f == null ? String(valeur) : `${fmtFarads(f)}${tension ? ` / ${tension[1]} V` : ''}`;
  }
  return String(valeur);
}

/** « 4,7–22 kΩ », « 470 Ω–2,2 kΩ », « 47 nF–1 µF », « 100–470 nF » → bornes en unité de base, ou null. */
function bornes(plage, farads) {
  const seule = plageTexte(plage).split(', ')[0];
  const [a, b] = seule.split('–');
  if (!b) return null;
  const u = farads ? { nF: 1e-9, µF: 1e-6 } : { Ω: 1, kΩ: 1e3, MΩ: 1e6 };
  const lu = (s, defaut) => {
    const m = s.trim().match(/^([\d,]+)\s*(nF|µF|Ω|kΩ|MΩ)?$/);
    if (!m) return null;
    const unite = m[2] || defaut;
    return unite ? Number(m[1].replace(',', '.')) * u[unite] : null;
  };
  const uniteB = b.trim().match(/(nF|µF|Ω|kΩ|MΩ)$/)?.[1];
  const hi = lu(b, uniteB);
  const lo = lu(a, uniteB);
  return lo && hi ? { lo, hi } : null;
}

const NIVEAU = { bonne: 'bonne', correcte: 'correcte', limite: 'limite' };

// --- Alternatives des autres composants (diodes, transistors, régulateur, LED, connecteurs, DevKit) --
// Clé : valeur de la pièce dans les données de la carte. Niveaux : bonne (équivalente), correcte (avec une
// réserve écrite), limite (à n'utiliser qu'à défaut), à éviter (déconseillée par le dépôt de la carte).
// Source : n3_firmwires, hardware/n3-universal/COMMANDE.md et achats/prix.py (repli et pièces refusées).
// Étiquette [estimé] : repli documenté mais non essayé sur la carte ; [à vérifier] : connaissance générale.
const SOURCE = 'd\'après COMMANDE.md et achats/prix.py de la carte';
const ALT_PIECES = {
  '1N5822': { tag: '[estimé]', liste: [['SR360 ou SB340', 'bonne', 'Schottky 3 A, même boîtier DO-201'], ['1N4007', 'à éviter', 'chute de 0,8 V trop forte'], ['1N5819', 'à éviter', '1 A seulement']], note: 'une Schottky 3 A 40 V convient' },
  '1.5KE6.8A': { tag: '[estimé]', liste: [['P6KE6.8A', 'correcte', 'boîtier DO-15, pattes 0,8 mm, mêmes trous']], note: 'la 1.5KE6.8A est parfois en rupture : commander tôt' },
  '1.5KE18A': { tag: '[estimé]', liste: [['P6KE18A', 'correcte', 'boîtier DO-15, mêmes trous'], ['TVS 15 V', 'à éviter', 'ne remplace pas la 18 V']], note: '' },
  '1N4744A': { tag: '[à vérifier]', liste: [['1N4744 (sans A)', 'correcte', 'même zener 15 V 1 W, tolérance plus large'], ['autre zener 15 V 1 W DO-41', 'correcte', '']], note: '' },
  BAT85: { tag: '[estimé]', liste: [['BAT42 (DO-35)', 'bonne', 'se pose sur les trous'], ['BAT43W (SOD-123, CMS)', 'correcte', 'se pose sur les pastilles centrales de l\'empreinte']], note: 'le BAT85 traversant est épuisé chez le fournisseur du colis' },
  IRF4905: { tag: '[estimé]', liste: [['IRF9540N', 'limite', 'résistance à l\'état passant plus élevée : plus de chute de tension']], note: 'pièce spéciale : pas de repli équivalent' },
  'BC337-40': { tag: '[estimé]', liste: [['autre BC337 (-16, -25)', 'bonne', 'brochage C-B-E identique']], note: 'tout BC337 convient' },
  LD1117V33: { tag: '[estimé]', liste: [['LM1117T-3.3 (TO-220)', 'bonne', 'même brochage']], note: 'pas de version CMS (SOT-223)' },
  verte: { tag: '[à vérifier]', liste: [['LED 5 mm d\'une autre couleur', 'correcte', 'luminosité différente avec la même résistance R13']], note: '' },
  'Bornier_5.08': { tag: '[à vérifier]', liste: [['bornier à vis KF301 (pas 5,08 mm)', 'bonne', 'même pas, même nombre de plots']], note: '' },
  'Header servo': { tag: '[à vérifier]', liste: [['barrette mâle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'Header service': { tag: '[à vérifier]', liste: [['barrette mâle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'Header alim': { tag: '[à vérifier]', liste: [['barrette mâle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'Support OLED': { tag: '[à vérifier]', liste: [['barrette femelle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'Support I2C libre': { tag: '[à vérifier]', liste: [['barrette femelle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'Support I2C ext': { tag: '[à vérifier]', liste: [['barrette femelle sécable 2,54 mm coupée à la longueur', 'bonne', '']], note: '' },
  'ESP32 DevKitC 38 broches': { tag: '[à vérifier]', liste: [['clone de DevKitC 38 broches', 'correcte', 'même brochage attendu ; consommation de 9 à 15 mA selon les clones [mesuré]'], ['DevKit 30 broches', 'à éviter', 'autre brochage']], note: '' },
};
const MODELES_JUMPER = /^Jumper /;

/** Alternatives d'une pièce qui n'est ni une résistance ni un condensateur (valeur de la pièce → ALT_PIECES). */
function alternativesPiece(piece) {
  if (!piece) return null;
  const e = ALT_PIECES[piece.valeur] || (MODELES_JUMPER.test(piece.valeur || '') ? ALT_PIECES['Header service'] : null);
  if (!e) return null;
  const liste = e.liste.map(([valeur, niveau, detail]) => ({ valeur, niveau, detail }));
  const corps = liste.map((x) => `${x.valeur} (${x.niveau}${x.detail ? ` : ${x.detail}` : ''})`).join(' ; ');
  const note = [e.note, SOURCE].filter(Boolean).join(' ; ');
  return { precis: false, liste, note, contraintes: '', tag: e.tag, texte: `${corps}${note ? ` — ${note}` : ''} ${e.tag}`.trim() };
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
  const resistance = /^R\d/.test(piece.ref);
  const tag = piece.plageTag || '';
  const cond = piece.plageCondition || '';
  const sortie = (o) => ({ precis: piece.classe === 'PRÉCIS', liste: [], note: '', contraintes: '', tag, ...o });
  const fabrique = (o) => {
    const texte = o.liste.length
      ? `${o.liste.map((x) => `${x.valeur} (${x.niveau})`).join(', ')}${o.note ? ` ; ${o.note}` : ''}`
      : o.note;
    return { ...o, texte: `${texte}${tag ? ` ${tag}` : ''}`.trim() };
  };

  if (piece.classe === 'PRÉCIS') {
    const plage = plageTexte(piece.plage);
    let note = 'aucune valeur voisine : on garde la valeur posée';
    if (/^rapport/.test(plage)) note = 'aucune valeur seule : change la paire entière, en gardant le rapport indiqué';
    else if (/±\s?1 %/.test(plage)) note = 'aucune valeur voisine ; une résistance à 5 % marche aussi, avec une erreur plus grande (5 % au lieu de 1 %)';
    else if (/5 % suffit/.test(cond)) note = 'aucune valeur voisine ; une résistance à 5 % suffit';
    else if (/ne pas augmenter/.test(cond)) note = 'aucune valeur plus grande ; une valeur plus petite n\'est pas simulée';
    return fabrique(sortie({ note }));
  }
  if (/^toute valeur/.test(piece.plage)) {
    return fabrique(sortie({ note: 'toute valeur convient, la pièce étant hors circuit' }));
  }

  const nominal = resistance ? ohmsDe(piece.valeur) : faradsDe(piece.valeur);
  const lim = bornes(piece.plage, !resistance);
  if (!nominal || !lim) return fabrique(sortie({ note: '' }));
  const serie = resistance ? E12 : E6;
  const valeurs = new Set();
  const decades = resistance ? [0, 1, 2, 3, 4, 5] : [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3];
  for (const d of decades) for (const e of serie) {
    const v = e * 10 ** d / (resistance ? 10 : 10);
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
