// Glossaire n³ : lecture de data/glossaire/*.yml et liens automatiques vers les définitions.
// Une seule source (les fichiers YAML), plusieurs rendus : la page /glossaire/, /glossaire.json
// (lu par le script qui ouvre la définition sur la page en cours) et les liens posés sur chaque occurrence
// des termes, dans tout le contenu des pages (lierTermes) : la transformation « glossaire » d'eleventy.config.js
// passe sur le <main> de chaque page, et lib/rendu.mjs sur les textes des guides, des fiches et du JSON embarqué
// de Souder et d'Explorer. Le schéma d'une entrée est décrit dans data/glossaire/LISEZMOI.md.
// Ce module ne dépend pas de lib/rendu.mjs (c'est rendu.mjs qui l'appelle).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';

// fileURLToPath : le chemin reste juste dans un dossier dont le nom porte un espace ou un accent.
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

const CHAMPS = new Set(['id', 'terme', 'aussi', 'lier', 'sauf', 'prio', 'court', 'pourquoi', 'plus', 'confondre', 'voir', 'source', 'nominal', 'une_fois']);
const CHAMPS_TEXTE = ['court', 'pourquoi', 'plus', 'confondre'];
const CHAMPS_LISTE = ['aussi', 'lier', 'sauf', 'voir', 'nominal'];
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
      if (e.une_fois !== undefined && typeof e.une_fois !== 'boolean') problemes.push(`${ou} : « une_fois » vaut true ou false`);
      // Listes de textes. Sans guillemets, YAML coupe « 5,2 V » en 5 et « 2 V », et lit 104 comme un nombre.
      const listes = {};
      for (const k of CHAMPS_LISTE) {
        const v = e[k] === undefined ? [] : e[k];
        if (!Array.isArray(v)) { problemes.push(`${ou} : « ${k} » doit être une liste`); listes[k] = []; continue; }
        const mal = v.filter((x) => typeof x !== 'string' || !x.trim());
        if (mal.length) problemes.push(`${ou} : « ${k} » contient une valeur qui n'est pas un texte (${mal.map((x) => JSON.stringify(x)).join(', ')}) : mets chaque valeur entre guillemets (un nombre, une virgule décimale)`);
        listes[k] = v.filter((x) => typeof x === 'string' && x.trim());
      }
      for (const f2 of listes.lier) {
        if (f2 !== f2.trim() || /[.,;:!?]$/.test(f2)) problemes.push(`${ou} : la forme « ${f2} » finit par une ponctuation ou un espace (la ponctuation qui suit un mot est déjà acceptée)`);
        const cle = f2.toLowerCase();
        if (formes.has(cle) && formes.get(cle) !== e.id) problemes.push(`${ou} : la forme « ${f2} » est déjà liée à ${formes.get(cle)}`);
        formes.set(cle, e.id);
      }
      for (const s of listes.sauf) {
        if (!listes.lier.some((f2) => s.toLowerCase().includes(f2.toLowerCase()))) problemes.push(`${ou} : sauf « ${s} » ne contient aucune forme de « lier » (il n'écarte rien)`);
      }
      entrees.push({
        ...e,
        ...listes,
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

/** Le balisage d'un lien de glossaire : le même partout (textes, page /glossaire/, contrôles, glossaire.js). */
export const lienGlossaire = (id, texte) => `<a class="gl" href="/glossaire/#${id}" data-gl="${id}">${texte}</a>`;

// Découpe le HTML en textes (indices pairs) et balises (indices impairs). Une balise va jusqu'à son « > » final :
// un « > » dans une valeur d'attribut entre guillemets (x-show="n > 1", r => …) ou dans un commentaire n'y met pas fin.
const BALISE = /(<!--[\s\S]*?-->|<\/?[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>)/;
const NOM_BALISE = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([\s\S]*)>$/;
// Balises sans contenu : elles n'ouvrent rien.
const VIDES = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
// Balises dont le contenu n'est pas du HTML : tout y est ignoré jusqu'à leur fermeture.
const BRUTES = new Set(['script', 'style', 'textarea']);
// Aucun lien dans ces balises : un lien ou un bouton (pas de lien dans un lien), un titre, un code, une marque de
// relecture, une légende, un en-tête de tableau, un dessin, et les libellés de formulaire (un appui sur un libellé
// doit cocher sa case ; une <option> n'accepte que du texte).
const A_SAUTER = new Set(['a', 'button', 'code', 'figcaption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'legend', 'mark', 'option', 'pre', 'script', 'select', 'style', 'summary', 'svg', 'textarea', 'th']);
// Ni dans un élément qui porte l'une de ces classes (mot entier de l'attribut class) : étiquette de preuve, « à venir »,
// case à cocher d'un tableau, nom d'Olu, pastille (étiquette en ligne, affichée en flex), lien de glossaire.
const CLASSES_A_SAUTER = new Set(['preuve', 'a-venir', 'a-venir-t', 'case', 'olu-nom', 'pastille', 'gl']);
const classesDe = (attributs) => {
  const m = attributs.match(/(?:^|\s)class\s*=\s*(?:"([^"]*)"|'([^']*)')/);
  return m ? (m[1] ?? m[2]).split(/\s+/) : [];
};

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const motif = (forme) => echapper(forme).replace(/ /g, '(?:[ \\u00a0]|&nbsp;)').replace(/'/g, "['’]");
// Espace insécable et apostrophe typographique : même mot. La casse est gardée.
const normalise = (m) => m.replace(/&nbsp;|\u00a0/g, ' ').replace(/’/g, "'");
const enMajuscule = (f) => { const [c] = f; return c.toLocaleUpperCase('fr') + f.slice(c.length); };

let _matcher = null;
function matcher() {
  const { entrees } = lireGlossaire(); // refait _matcher si les fichiers ont changé
  if (_matcher) return _matcher;
  // Une occurrence est liée si elle est écrite comme la forme déclarée, ou avec sa seule première lettre en majuscule
  // (début de phrase). « commande » lie « commande » et « Commande », pas « COMMANDE.md » ; « AUTO » ne lie que « AUTO ».
  const idDe = new Map();
  const uneFois = new Set();
  const sauf = new Map();
  for (const e of entrees) {
    for (const f of e.lier) {
      const n = normalise(f);
      if (!idDe.has(n)) idDe.set(n, e.id);
      if (!idDe.has(enMajuscule(n))) idDe.set(enMajuscule(n), e.id);
    }
    if (e.une_fois) uneFois.add(e.id);
    // Contextes à ne pas lier (homonymes), reconnus sans tenir compte des majuscules.
    if (e.sauf.length) sauf.set(e.id, new RegExp(e.sauf.map((s) => motif(normalise(s))).join('|'), 'giu'));
  }
  const formes = [...idDe.keys()].sort((a, b) => b.length - a.length); // la forme la plus longue gagne
  _matcher = {
    re: formes.length ? new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${formes.map(motif).join('|')})(?![\\p{L}\\p{N}_])`, 'gu') : null,
    id: (m) => idDe.get(normalise(m)),
    uneFois,
    sauf,
  };
  return _matcher;
}

/**
 * Pose un lien de glossaire sur chaque occurrence des formes « lier » dans le HTML donné. Pour un terme très
 * fréquent (`une_fois: true`), sur la première seulement : un appel = un texte (une section de guide, une ligne,
 * puis la page entière, où un lien déjà posé compte comme première occurrence).
 * Aucun lien n'est posé :
 *  - dans une balise d'A_SAUTER (lien, bouton, titre, summary, code, pre, mark, th, figcaption, svg, script, style,
 *    textarea, label, legend, select, option) ;
 *  - dans un élément de classe preuve, a-venir, a-venir-t, case, olu-nom, pastille ou gl ;
 *  - dans un attribut ni dans un commentaire ;
 *  - sur une occurrence prise dans un contexte `sauf` de son entrée (homonyme).
 * Le texte lui-même ne change pas : seule une balise <a> l'entoure.
 */
export function lierTermes(html) {
  const { re, id, uneFois, sauf } = matcher();
  if (!re || !html) return html;
  const morceaux = html.split(BALISE);

  // Contextes `sauf` : cherchés dans le texte sans ses balises (« la <b>pompe</b> du réservoir » est reconnu).
  // ecartes : pour chaque terme concerné, les plages [début, fin] du texte nu où il n'est pas lié.
  const debuts = [];
  let ecartes = null;
  if (sauf.size) {
    let nu = '';
    for (let k = 0; k < morceaux.length; k += 2) { debuts[k] = nu.length; nu += morceaux[k]; }
    for (const [i, reSauf] of sauf) {
      for (const m of nu.matchAll(reSauf)) {
        if (!ecartes) ecartes = new Map();
        if (!ecartes.has(i)) ecartes.set(i, []);
        ecartes.get(i).push([m.index, m.index + m[0].length]);
      }
    }
  }

  const vus = new Set();
  const pile = [];
  return morceaux
    .map((seg, k) => {
      if (k % 2) {
        const m = seg.match(NOM_BALISE); // un commentaire ne correspond pas
        if (!m) return seg;
        const [, fermante, nom0, reste] = m;
        const nom = nom0.toLowerCase();
        const haut = pile[pile.length - 1];
        if (haut && BRUTES.has(haut.nom) && !(fermante && nom === haut.nom)) return seg;
        if (VIDES.has(nom) || reste.endsWith('/')) return seg;
        if (fermante) {
          for (let i = pile.length - 1; i >= 0; i--) {
            if (pile[i].nom === nom) { pile.length = i; break; }
          }
        } else {
          pile.push({ nom, saute: A_SAUTER.has(nom) || classesDe(reste).some((c) => CLASSES_A_SAUTER.has(c)) });
          // Un lien déjà posé compte comme première occurrence (appel sur une page dont les sections sont déjà liées).
          const deja = nom === 'a' && reste.match(/\bdata-gl="([^"]+)"/);
          if (deja) vus.add(deja[1]);
        }
        return seg;
      }
      if (!seg || pile.some((p) => p.saute)) return seg;
      return seg.replace(re, (m, pos) => {
        const i = id(m);
        if (!i || (uneFois.has(i) && vus.has(i))) return m;
        const ici = debuts[k] + pos;
        if (ecartes?.get(i)?.some(([a, b]) => ici >= a && ici < b)) return m;
        vus.add(i);
        return lienGlossaire(i, m);
      });
    })
    .join('');
}
