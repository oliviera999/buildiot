// Fiches pièces à deux niveaux : une fiche par référence ET par profil.
//
// Schéma (documenté dans data/fiches/LISEZMOI.md) : data/fiches/<famille>.yml associe à chaque
// référence une liste de « variantes ». Chaque variante dit pour quels profils elle vaut :
//
//   R57:
//     - profils: [msp1, n3pp, ffp5cs-230v, ffp5cs-12v]
//       generique: Texte court pour un élève de lycée (Markdown).
//       plus_loin: Rôle détaillé de cette pièce dans cette carte (Markdown).
//       voir: [Q12, D12]        # facultatif : renvois vers d'autres fiches du même profil
//       nominal: ['3 A']        # facultatif : valeurs nominales de la fiche technique de la pièce
//
// Une pièce posée sur plusieurs profils avec le même rôle partage le texte d'une variante, mais la
// fiche reste par profil : `fiche(profil, ref)` rend la variante qui couvre ce profil.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { ohmsDe, faradsDe } from './tolerances.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DOSSIER = path.join(RACINE, 'data', 'fiches');

/** Familles (un fichier chacune) : sert à ranger et à confier la rédaction par lots. */
export const FAMILLES = [
  { id: 'resistances', titre: 'Résistances' },
  { id: 'condensateurs', titre: 'Condensateurs' },
  { id: 'diodes-led', titre: 'Diodes et LED' },
  { id: 'transistors-regulateurs', titre: 'Transistors et régulateur' },
  { id: 'connecteurs', titre: 'Connecteurs, supports et jack' },
  { id: 'borniers-cavaliers', titre: 'Borniers et cavaliers' },
  { id: 'divers', titre: 'DevKit, entretoises et points de test' },
];

/** Famille attendue d'une pièce (d'après sa référence et son empreinte). */
export function familleDe(piece) {
  const r = piece.ref;
  if (/^R\d/.test(r)) return 'resistances';
  if (/^C\d/.test(r)) return 'condensateurs';
  if (/^(D|LED)\d/.test(r)) return 'diodes-led';
  if (/^(Q|U)\d/.test(r)) return 'transistors-regulateurs';
  if (/^JP\d/.test(r)) return 'borniers-cavaliers';
  if (/^J\d/.test(r)) return /TerminalBlock/i.test(piece.empreinte || '') ? 'borniers-cavaliers' : 'connecteurs';
  return 'divers';
}

const CHAMPS = new Set(['profils', 'generique', 'plus_loin', 'voir', 'nominal']);

/**
 * Lit data/fiches/*.yml. Rend { variantes: [{fichier, ref, profils, generique, plus_loin, voir,
 * nominal}], problemes: [texte] } ; les problèmes de forme sont rendus, pas levés.
 */
export function lireFiches(dossier = DOSSIER) {
  const variantes = [];
  const problemes = [];
  if (!fs.existsSync(dossier)) return { variantes, problemes };
  for (const nom of fs.readdirSync(dossier).filter((n) => n.endsWith('.yml')).sort()) {
    const fichier = nom.replace(/\.yml$/, '');
    let doc;
    try {
      doc = yaml.load(fs.readFileSync(path.join(dossier, nom), 'utf8')) || {};
    } catch (e) {
      problemes.push(`data/fiches/${nom} : YAML illisible (${e.message.split('\n')[0]})`);
      continue;
    }
    for (const [ref, liste] of Object.entries(doc)) {
      if (!Array.isArray(liste)) {
        problemes.push(`data/fiches/${nom} ${ref} : une liste de variantes est attendue`);
        continue;
      }
      liste.forEach((v, i) => {
        const ou = `data/fiches/${nom} ${ref} (variante ${i + 1})`;
        if (!v || typeof v !== 'object') return problemes.push(`${ou} : variante vide`);
        for (const k of Object.keys(v)) if (!CHAMPS.has(k)) problemes.push(`${ou} : champ inconnu « ${k} »`);
        if (!Array.isArray(v.profils) || !v.profils.length) problemes.push(`${ou} : « profils » manquant`);
        variantes.push({
          fichier,
          ref,
          profils: Array.isArray(v.profils) ? v.profils : [],
          generique: typeof v.generique === 'string' ? v.generique.trim() : '',
          plus_loin: typeof v.plus_loin === 'string' ? v.plus_loin.trim() : '',
          voir: Array.isArray(v.voir) ? v.voir : [],
          nominal: Array.isArray(v.nominal) ? v.nominal.map(String) : [],
        });
      });
    }
  }
  return { variantes, problemes };
}

/** Index « profil/ref » → variante (la première trouvée ; les doublons sont signalés par verifier). */
export function indexer(variantes) {
  const index = new Map();
  for (const v of variantes) for (const p of v.profils) if (!index.has(`${p}/${v.ref}`)) index.set(`${p}/${v.ref}`, v);
  return index;
}

/** Adresse de la page d'une fiche. */
export const urlFiche = (profil, ref) => `/piece/${profil}/${ref}/`;

/**
 * Pièces d'alimentation possibles d'un profil : fixes, plus les entrées qui peuvent compter (J1, J2,
 * selon le réglage de départ du mode Souder). Souder, la fiche et l'Explorer lisent tous cette liste.
 */
export function piecesAlim(p) {
  const s = new Set(p.alimFixe);
  for (const r of p.entree?.defaut_alim || []) s.add(r);
  for (const o of p.entree?.options || []) for (const r of o.alim || []) s.add(r);
  for (const x of Object.values(p.pieces)) if (x.alim) s.add(x.ref);
  return s;
}

/**
 * Avertissement « Règle. » du guide commun (section 8) : il vaut pour toute pièce d'alimentation.
 * Rend { section, md } (la section 8 et le paragraphe de la règle), ou null s'il est introuvable.
 */
export function regleAlim(commun) {
  const section = commun.sections.find((s) => /^8\./.test(s.titre));
  const md = section?.md.split(/\n\n+/).find((b) => /^\*\*Règle\.\*\*/.test(b.trim()))?.trim();
  return md ? { section, md } : null;
}

/**
 * Rôle affiché d'une pièce, le même dans Souder, la fiche et l'Explorer : la phrase du guide ;
 * à défaut, la première phrase de sa fiche ; en dernier recours seulement, le rôle technique des données.
 */
export function roleAffiche(piece, variante) {
  return piece.role || phrases(variante?.generique || '')[0] || piece.roleTechnique || '';
}

/** Ordre naturel des références : R2 avant R10, JP avant LED. */
export const ordreRefs = (a, b) => a.localeCompare(b, 'fr', { numeric: true });

/**
 * Emplacements laissés vides, étape par étape : pour chaque profil, les références non posées
 * (`nonPoses`) qui se posent à cette étape sur un autre profil. L'image d'une étape montre toute la
 * carte : l'élève sait ainsi quels emplacements restent vides exprès. Une référence posée sur aucun
 * profil n'apparaît nulle part. Rend { profil: { étape: [références triées] } }.
 */
export function videsParEtape(profils) {
  const out = {};
  for (const p of profils) {
    const parEtape = {};
    for (const ref of p.nonPoses || []) {
      const etapes = new Set(profils.filter((q) => q !== p && q.pieces[ref]).map((q) => q.pieces[ref].etape));
      for (const n of etapes) (parEtape[n] ||= []).push(ref);
    }
    for (const liste of Object.values(parEtape)) liste.sort(ordreRefs);
    out[p.id] = parEtape;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Règle « aucun chiffre électrique sans étiquette » (contrôle bloquant, scripts/controles/fiches.mjs).
//
// Un « chiffre électrique » est un nombre suivi d'une unité : V, mV, A, mA, µA, Ω, kΩ, MΩ, k ou M
// seuls (100 k), F, µF, nF, pF, W, mW, Hz, Wh, mAh, Ah, VA, ms, µs, °C… Il passe si l'une de ces
// conditions est vraie :
//  1. une étiquette ([mesuré], [simulé], [estimé], [calculé], [à vérifier…]) est dans la même
//     phrase ;
//  2. c'est la valeur nominale de la pièce de la fiche (champ valeur des données, par exemple
//     « 10k » ou « 1000u/16V », ou champ `nominal` de la fiche pour la fiche technique) ;
//  3. c'est la valeur nominale d'une autre pièce citée par sa référence dans la même phrase
//     (« R58 (100 kΩ) ») ;
//  4. c'est une tension nommée de la carte : 3,3 V, 5 V, 12 V, 230 V (noms des rails et des
//     sources, comme +5V ou +3V3 sur le schéma) ou 5,2 V (consigne de réglage écrite dans les
//     guides msp1 et ffp5cs 12 V).
// ---------------------------------------------------------------------------------------------
export const TENSIONS_NOMMEES = ['3,3 V', '5 V', '12 V', '230 V', '5,2 V'];
const PREFIXES = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, μ: 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, '': 1 };
// Unités longues d'abord (« Wh » avant « W », « VA » avant « V ») ; durées et température à part.
const UNITE = /(\d+(?:[.,]\d+)?)\s?(?:([pnuµμmkKM]?)(Wh|Ah|VA|Hz|V|A|F|W|Ω)|([mµμ])(s)|(°C)|([kKM])(?:Ω|\s?ohms?)?|(ohms?))(?![\p{L}\d])/gu;
const ETIQUETTE = /\[(?:mesuré|simulé|estimé|calculé|(?:ATTENTION )?(?:à vérifier|À VÉRIFIER|À CONFIRMER))[^\]]*\]/;

/** « 4,7 kΩ » → { v: 4700, u: 'Ω' }. */
function grandeur(nombre, prefixe, unite) {
  return { v: Number(nombre.replace(',', '.')) * (PREFIXES[prefixe] ?? 1), u: unite };
}

/** Toutes les grandeurs d'un texte, avec leur position. */
export function grandeurs(texte) {
  const out = [];
  for (const m of texte.matchAll(UNITE)) {
    const [, n, pre, u, preDuree, duree, degres, kSeul, ohm] = m;
    if (u) out.push({ ...grandeur(n, pre, u), brut: m[0], i: m.index });
    else if (duree) out.push({ ...grandeur(n, preDuree, duree), brut: m[0], i: m.index });
    else if (degres) out.push({ ...grandeur(n, '', degres), brut: m[0], i: m.index });
    else if (kSeul) out.push({ ...grandeur(n, kSeul, 'Ω'), brut: m[0], i: m.index });
    else if (ohm) out.push({ ...grandeur(n, '', 'Ω'), brut: m[0], i: m.index });
  }
  return out;
}

/** Valeurs nominales lues dans le champ « valeur » des données : « 10k », « 100n », « 1000u/16V ». */
export function nominauxDeValeur(valeur, ref = '') {
  const out = [];
  const v = String(valeur || '');
  // Résistances et condensateurs : même lecture que pour la valeur affichée (lib/tolerances.mjs).
  const ohms = /^R\d/.test(ref) ? ohmsDe(v) : null;
  if (ohms != null) out.push({ v: ohms, u: 'Ω' });
  const farads = /^C\d/.test(ref) ? faradsDe(v) : null;
  if (farads != null) out.push({ v: farads, u: 'F' });
  // Autres grandeurs écrites avec leur unité dans la valeur : la tension de « 1000u/16V ».
  for (const m of v.matchAll(/(\d+(?:[.,]\d+)?)\s?([pnuµμmkM]?)(V|A|F|W|Ω)\b/g)) out.push(grandeur(m[1], m[2], m[3]));
  return out;
}

const egal = (a, b) => a.u === b.u && Math.abs(a.v - b.v) <= 1e-9 + Math.abs(b.v) * 1e-6;
const NOMMEES = TENSIONS_NOMMEES.map((t) => grandeurs(t)[0]);

/** Phrases d'un texte Markdown (coupure après . ! ? ; ou fin de ligne / de puce). */
export function phrases(texte) {
  return texte
    .split(/\n+|(?<=[.!?;])\s+(?=[^\s])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Chiffres électriques sans étiquette d'un texte de fiche.
 * @param texte Markdown de la fiche
 * @param nominaux grandeurs autorisées pour la pièce elle-même
 * @param nominauxDe fonction ref → grandeurs nominales d'une autre pièce du profil
 */
export function chiffresSansEtiquette(texte, nominaux = [], nominauxDe = () => []) {
  const fautes = [];
  for (const ph of phrases(texte)) {
    if (ETIQUETTE.test(ph)) continue;
    const autres = (ph.match(/\b(?:LED|JP|TP|[RCDJQUAH])\d+\b/g) || []).flatMap((r) => nominauxDe(r));
    for (const g of grandeurs(ph)) {
      if (nominaux.some((n) => egal(g, n))) continue;
      if (autres.some((n) => egal(g, n))) continue;
      if (NOMMEES.some((n) => egal(g, n))) continue;
      fautes.push({ brut: g.brut, phrase: ph });
    }
  }
  return fautes;
}

/** Grandeurs nominales d'une pièce d'un profil (données + champ `nominal` de sa fiche). */
export function nominauxPiece(piece, variante) {
  return [...nominauxDeValeur(piece.valeur, piece.ref), ...(variante?.nominal || []).flatMap((t) => grandeurs(t))];
}
