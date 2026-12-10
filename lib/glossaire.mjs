// Glossaire n³ : lecture de data/glossaire/*.yml et liens automatiques vers les définitions.
// Une seule source (les fichiers YAML), plusieurs rendus : la page /glossaire/, /glossaire.json
// (lu par le script qui ouvre la définition sur la page en cours) et les liens posés dans les textes
// des guides et des fiches (lierTermes).
// Ce module ne dépend pas de lib/rendu.mjs (c'est rendu.mjs qui l'appelle).
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';

const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const DOSSIER = path.join(RACINE, 'data', 'glossaire');

/** Rubriques, dans l'ordre d'affichage. Un fichier data/glossaire/<id>.yml par rubrique. */
export const RUBRIQUES = [
  { id: 'projet', titre: 'Projet, site et navigation' },
  { id: 'profils', titre: 'Profils et usages' },
  { id: 'atelier', titre: 'Outillage, atelier et sécurité' },
  { id: 'gestes', titre: 'Gestes et qualité de soudure' },
  { id: 'mesure', titre: 'Lecture, mesure et contrôle' },
  { id: 'passifs', titre: 'Résistances et condensateurs' },
  { id: 'semiconducteurs', titre: 'Diodes, transistors et boîtiers' },
  { id: 'alimentation', titre: 'Alimentation et énergie' },
  { id: 'connectique', titre: 'Connectique et mécanique' },
  { id: 'capteurs', titre: 'Capteurs, modules et périphériques' },
  { id: 'bus', titre: 'Bus, signaux et sigles informatiques' },
  { id: 'preuves', titre: 'Étiquettes de fiabilité' },
  { id: 'notations', titre: 'Préfixes de référence et notations' },
];

const CHAMPS = new Set(['id', 'terme', 'aussi', 'lier', 'prio', 'court', 'pourquoi', 'plus', 'confondre', 'voir', 'source', 'nominal', 'une_fois']);
const CHAMPS_TEXTE = ['court', 'pourquoi', 'plus', 'confondre'];
export const LIEN_EXPLICITE = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

let cache = null;
let signature = '';

/** Empreinte des fichiers (noms et dates) : le cache se refait quand on modifie un fichier (npm run dev). */
function empreinteDossier(dossier) {
  if (!fs.existsSync(dossier)) return '';
  return fs.readdirSync(dossier).filter((f) => f.endsWith('.yml')).map((f) => `${f}:${fs.statSync(path.join(dossier, f)).mtimeMs}`).join('|');
}

/** Lit tous les fichiers du dossier. Renvoie { entrees, problemes } ; chaque problème est une phrase. */
export function lireGlossaire(dossier = DOSSIER) {
  const sig = dossier === DOSSIER ? empreinteDossier(dossier) : '';
  if (cache && dossier === DOSSIER && sig === signature) return cache;
  const entrees = [];
  const problemes = [];
  const ids = new Map();
  const formes = new Map();
  const fichiers = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith('.yml')) : [];
  for (const f of fichiers) {
    const rubrique = f.replace(/\.yml$/, '');
    if (!RUBRIQUES.some((r) => r.id === rubrique)) problemes.push(`${f} : rubrique inconnue (voir RUBRIQUES dans lib/glossaire.mjs)`);
    let liste;
    try {
      liste = yaml.load(fs.readFileSync(path.join(dossier, f), 'utf8'));
    } catch (e) {
      problemes.push(`${f} : YAML illisible (${e.message.split('\n')[0]})`);
      continue;
    }
    if (!Array.isArray(liste)) {
      problemes.push(`${f} : une liste d'entrées est attendue`);
      continue;
    }
    for (const e of liste) {
      const ou = `${f} ${e?.id || '?'}`;
      if (!e || typeof e !== 'object') { problemes.push(`${f} : entrée vide`); continue; }
      for (const k of Object.keys(e)) if (!CHAMPS.has(k)) problemes.push(`${ou} : champ inconnu « ${k} »`);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id || '')) problemes.push(`${ou} : id absent ou invalide`);
      if (ids.has(e.id)) problemes.push(`${ou} : id déjà pris dans ${ids.get(e.id)}`);
      ids.set(e.id, f);
      if (!e.terme) problemes.push(`${ou} : « terme » absent`);
      if (![1, 2, 3].includes(e.prio)) problemes.push(`${ou} : « prio » doit valoir 1, 2 ou 3`);
      if (!e.court || !String(e.court).trim()) problemes.push(`${ou} : « court » (définition en une phrase) absent`);
      if (e.prio === 3 && (e.pourquoi || e.plus)) problemes.push(`${ou} : un terme de priorité 3 n'a que le niveau 1 (« court »)`);
      if (!e.source) problemes.push(`${ou} : « source » absente (où le terme est attesté sur le site, ou « connaissance générale »)`);
      for (const f2 of e.lier || []) {
        const cle = String(f2).toLowerCase();
        if (formes.has(cle) && formes.get(cle) !== e.id) problemes.push(`${ou} : la forme « ${f2} » est déjà liée à ${formes.get(cle)}`);
        formes.set(cle, e.id);
      }
      entrees.push({
        aussi: [],
        lier: [],
        voir: [],
        ...e,
        rubrique,
        court: String(e.court || '').trim(),
        pourquoi: e.pourquoi ? String(e.pourquoi).trim() : '',
        plus: e.plus ? String(e.plus).trim() : '',
        confondre: e.confondre ? String(e.confondre).trim() : '',
      });
    }
  }
  // Renvois : voir et [[id]] doivent viser une entrée qui existe.
  for (const e of entrees) {
    for (const v of e.voir) if (!ids.has(v)) problemes.push(`${e.rubrique}.yml ${e.id} : voir → « ${v} » n'existe pas`);
    for (const k of CHAMPS_TEXTE) {
      for (const m of String(e[k]).matchAll(LIEN_EXPLICITE)) if (!ids.has(m[1])) problemes.push(`${e.rubrique}.yml ${e.id} : [[${m[1]}]] n'existe pas (champ ${k})`);
    }
  }
  const ordre = (e) => RUBRIQUES.findIndex((r) => r.id === e.rubrique);
  entrees.sort((a, b) => ordre(a) - ordre(b)); // tri stable : l'ordre du fichier est conservé dans une rubrique
  const res = { entrees, problemes };
  if (dossier === DOSSIER) { cache = res; signature = sig; _matcher = null; }
  return res;
}

// ---------- Liens automatiques ----------

const VIDES = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'col', 'source', 'wbr']);
const A_SAUTER = new Set(['a', 'code', 'mark', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'summary', 'script', 'style', 'svg', 'th', 'figcaption', 'pre', 'textarea']);
const CLASSES_A_SAUTER = /\b(?:preuve|a-venir|a-venir-t|case|olu-nom|gl)\b/;

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const motif = (forme) => echapper(forme).replace(/ /g, '(?:[ \\u00a0]|&nbsp;)').replace(/'/g, "['’]");
const normalise = (m) => m.toLowerCase().replace(/&nbsp;|\u00a0/g, ' ').replace(/’/g, "'");

let _matcher = null;
function matcher() {
  const { entrees } = lireGlossaire(); // refait _matcher si les fichiers ont changé
  if (_matcher) return _matcher;
  const idDe = new Map();
  const uneFois = new Set();
  for (const e of entrees) {
    for (const f of e.lier) idDe.set(normalise(String(f)), e.id);
    if (e.une_fois) uneFois.add(e.id);
  }
  const formes = [...idDe.keys()].sort((a, b) => b.length - a.length);
  _matcher = {
    re: formes.length ? new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${formes.map(motif).join('|')})(?![\\p{L}\\p{N}_])`, 'giu') : null,
    id: (m) => idDe.get(normalise(m)),
    uneFois,
  };
  return _matcher;
}

/**
 * Pose un lien de glossaire sur chaque occurrence des termes « lier » dans le HTML donné ; pour un terme
 * très fréquent (`une_fois: true`), sur la première seulement (un appel = un texte : une section de guide, une page). Les liens ne sont posés ni dans
 * un lien, un titre, un code, une marque de relecture, une étiquette de preuve ni un bouton.
 * Le texte lui-même ne change pas : seule une balise <a> l'entoure.
 */
export function lierTermes(html) {
  const { re, id, uneFois } = matcher();
  if (!re || !html) return html;
  const vus = new Set();
  const pile = [];
  return html
    .split(/(<[^>]+>)/)
    .map((seg) => {
      if (seg.startsWith('<')) {
        if (seg.startsWith('<!--')) return seg;
        const m = seg.match(/^<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>$/);
        if (!m) return seg;
        const [, fermante, nom0, reste] = m;
        const nom = nom0.toLowerCase();
        if (VIDES.has(nom) || reste.endsWith('/')) return seg;
        if (fermante) {
          for (let i = pile.length - 1; i >= 0; i--) {
            if (pile[i].nom === nom) { pile.length = i; break; }
          }
        } else {
          pile.push({ nom, saute: A_SAUTER.has(nom) || CLASSES_A_SAUTER.test(reste) });
          // Un lien déjà posé compte comme première occurrence (appel sur une page dont les sections sont déjà liées).
          const deja = nom === 'a' && reste.match(/\bdata-gl="([^"]+)"/);
          if (deja) vus.add(deja[1]);
        }
        return seg;
      }
      if (pile.some((p) => p.saute)) return seg;
      return seg.replace(re, (m) => {
        const i = id(m);
        if (!i || (uneFois.has(i) && vus.has(i))) return m;
        vus.add(i);
        return `<a class="gl" href="/glossaire/#${i}" data-gl="${i}">${m}</a>`;
      });
    })
    .join('');
}
