// Référence figée des passages de sécurité des guides : data/securite.lock.json.
//
// Pourquoi : un avertissement retiré ou adouci dans data/guides/<id>.md change en même temps le
// texte et la page ; comparer l'un à l'autre ne voit donc rien. Ce fichier garde, par guide, le
// texte exact de chaque passage de sécurité. « npm run verifier » échoue dès qu'un passage figé
// manque ou qu'un passage de sécurité n'est pas figé : tout changement devient une ligne visible
// dans le fichier de référence, donc dans la PR.
//
// Usage, une fois le changement validé par Oliv :
//   node scripts/figer-securite.mjs
//
// Ce module sert aussi à verifier.mjs et aux tests : il n'écrit rien quand il est importé.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FICHIER_REFERENCE = 'data/securite.lock.json';
export const COMMANDE = 'node scripts/figer-securite.mjs';

/**
 * Mots qui font d'un passage un passage de sécurité (cherchés sans tenir compte des majuscules,
 * une fois les marques [RELIRE …] retirées). La liste est large exprès : mieux vaut figer un
 * passage de trop qu'oublier un avertissement.
 */
export const MOTS_SECURITE = new RegExp(
  [
    // danger et interdits
    '(?<!ffp5cs )230\\s?V|secteur|danger|jamais|interdit|attention|sécurité|risqu',
    // atelier : personnes, yeux, air, mains
    'adulte|surveillance|lunettes|fumée|ventil|se lave',
    // chaleur, feu, blessures
    'brûl|chauff|chaud|odeur|explos|incendi|électrocut|électris|bless',
    // défauts électriques
    'court-circuit|fusible|disjoncteur|surtension',
    // sens des pièces et de la source
    "polarit|cathode|anode|négati|positi|(?:lettre|marque|repère) K\\b|\\bsens\\b|orient|ordre des pattes|à l[’']envers|invers",
    // alimentation et mise sous tension
    'sous tension|débranch|\\bsources?\\b|boost|buck|batterie|(?<!ffp5cs )12\\s?V|alimentation|une seule source|en même temps|pas d[’\']USB',
    // consignes « ne … pas » et contrôles avant mise sous tension (C1 à C9)
    'ne (?:se |la |le |les )?(?:branche|touche|câble|soude|respire|force|saute|relie|enfiche|remplace)|dans l[’\']ordre|^C[1-9]\\. ',
  ].join('|'),
  'iu',
);

/** Retire l'en-tête YAML d'un guide et unifie les fins de ligne. */
const corps = (md) => md.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');

/**
 * Texte exact d'un bloc de guide, sans sa mise en forme : marques [RELIRE …] retirées en entier
 * (complément compris), puces, titres, barres de tableau, gras et liens retirés, espaces réduits
 * à un seul. Les mots, les chiffres, les signes (≥, ≤, ±) et la ponctuation restent tels quels.
 */
export function texteDuBloc(bloc) {
  return bloc
    .replace(/\s*\[RELIRE[^\]]*\]/g, '')
    .replace(/^\s*:::.*$/gm, ' ')
    .replace(/^\s*(?:#+\s|>\s?|[-*+]\s|\d+\.\s|\|)\s*/gm, ' ')
    .replace(/(?<!\\)\|/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/\\(.)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Blocs d'un guide : paragraphes, puces et lignes de tableau, dans l'ordre du texte.
 * Rend [{ brut, texte, entete }] ; « entete » est le texte de la première ligne du tableau pour
 * une ligne de tableau, vide sinon. Images d'étape et lignes sans mot (séparateurs) sont laissées.
 */
export function blocsDuGuide(md) {
  const blocs = [];
  let entete = '';
  for (const brut of corps(md).split(/\n\s*\n|\n(?=\s*[-*] )|\n(?=\|)/)) {
    const ligneDeTableau = /^\s*\|/.test(brut);
    if (!ligneDeTableau) entete = '';
    if (/^\s*!\[/.test(brut)) continue;
    // La ligne « |---|---| » suit l'en-tête d'un tableau : la ligne d'avant est cet en-tête.
    if (/^\s*\|[\s|:-]+$/.test(brut)) {
      const avant = blocs[blocs.length - 1];
      entete = avant ? avant.texte : '';
      if (avant) avant.entete = entete;
      continue;
    }
    const texte = texteDuBloc(brut);
    if (!/[\p{L}\p{N}]/u.test(texte)) continue;
    blocs.push({ brut, texte, entete: ligneDeTableau ? entete : '' });
  }
  return blocs;
}

/**
 * Passages de sécurité d'un guide : texte exact de chaque bloc qui contient un mot de la liste.
 * Dans un tableau dont la première ligne contient un mot de la liste (« Pièces d'alimentation »,
 * « Cathode (K) reliée à »…), toutes les lignes comptent.
 */
export function passagesDeSecurite(md) {
  return blocsDuGuide(md)
    .filter((b) => MOTS_SECURITE.test(b.texte) || MOTS_SECURITE.test(b.entete))
    .map((b) => b.texte);
}

const court = (t, n = 110) => (t.length > n ? `${t.slice(0, n)}…` : t);
const mots = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
function ressemblance(a, b) {
  const [A, B] = [mots(a), mots(b)];
  const communs = [...A].filter((x) => B.has(x)).length;
  return communs / (A.size + B.size - communs || 1);
}
/** Autour de la première différence entre deux textes : « …ancien… » et « …nouveau… ». */
function difference(avant, apres) {
  let i = 0;
  while (i < avant.length && avant[i] === apres[i]) i += 1;
  const debut = Math.max(0, i - 40);
  const extrait = (t) => `${debut ? '…' : ''}${court(t.slice(debut), 90)}`;
  return `« ${extrait(avant)} » est devenu « ${extrait(apres)} »`;
}

/**
 * Compare la référence figée aux guides d'aujourd'hui.
 * « reference » : contenu de data/securite.lock.json ; « textes » : { guide: Markdown }.
 * Rend la liste des erreurs (vide si rien n'a bougé).
 */
export function controlerSecurite(reference, textes) {
  const erreurs = [];
  const suite = `à valider par Oliv, puis « ${COMMANDE} »`;
  const figes = reference?.guides;
  if (!figes || typeof figes !== 'object') return [`${FICHIER_REFERENCE} : référence illisible (lancer « ${COMMANDE} »)`];
  for (const g of Object.keys(figes)) {
    if (!(g in textes)) erreurs.push(`${g} : guide présent dans ${FICHIER_REFERENCE} mais plus dans le dépôt : ses avertissements ont disparu, ${suite}`);
  }
  for (const [g, md] of Object.entries(textes)) {
    if (!Array.isArray(figes[g])) { erreurs.push(`${g} : guide absent de ${FICHIER_REFERENCE} : ${suite}`); continue; }
    // Comparaison en comptant : un passage présent deux fois doit le rester.
    const restants = passagesDeSecurite(md);
    const retires = [];
    for (const t of figes[g]) {
      const i = restants.indexOf(t);
      if (i >= 0) restants.splice(i, 1);
      else retires.push(t);
    }
    // Un bloc d'aujourd'hui qui ressemble beaucoup au passage qui manque : c'est le même, modifié.
    // On cherche d'abord parmi les passages de sécurité nouveaux, puis dans tout le guide (un
    // avertissement adouci peut ne plus contenir aucun mot de la liste).
    const autres = blocsDuGuide(md).map((b) => b.texte).filter((x) => !figes[g].includes(x));
    const plusProche = (t, liste) => liste.map((n) => [ressemblance(t, n), n]).sort((a, b) => b[0] - a[0])[0];
    for (const t of retires) {
      let proche = plusProche(t, restants);
      if (proche && proche[0] >= 0.6) restants.splice(restants.indexOf(proche[1]), 1);
      else proche = plusProche(t, autres);
      if (proche && proche[0] >= 0.6) erreurs.push(`${g} : avertissement retiré ou modifié : ${difference(t, proche[1])} : ${suite}`);
      else erreurs.push(`${g} : avertissement retiré ou modifié : « ${court(t)} » ne se trouve plus dans le guide : ${suite}`);
    }
    for (const t of restants) erreurs.push(`${g} : nouveau passage de sécurité, pas encore figé : « ${court(t)} » : ${suite}`);
  }
  return erreurs;
}

/** Contenu de data/securite.lock.json pour les guides donnés ({ guide: Markdown }). */
export function figer(textes) {
  return {
    _lisezmoi: [
      'Référence figée des passages de sécurité des guides (data/guides/*.md).',
      'Ne pas modifier à la main. « npm run verifier » échoue si un passage figé manque dans un guide, ou si un passage de sécurité du guide n\'est pas ici.',
      `Après un changement validé par Oliv : ${COMMANDE}`,
      'Un passage = un paragraphe, une puce ou une ligne de tableau qui contient un mot de la liste MOTS_SECURITE (scripts/figer-securite.mjs). Texte exact, sans la mise en forme ni les marques [RELIRE …].',
    ],
    guides: Object.fromEntries(Object.entries(textes).map(([g, md]) => [g, passagesDeSecurite(md)])),
  };
}

/** Textes des guides du dépôt : { guide: Markdown }. */
export function lireGuides(guides, racine = RACINE) {
  return Object.fromEntries(guides.map((g) => [g, readFileSync(join(racine, 'data', 'guides', `${g}.md`), 'utf8')]));
}

/** Référence du dépôt, ou null si le fichier manque ou n'est pas du JSON. */
export function lireReference(racine = RACINE) {
  try {
    return JSON.parse(readFileSync(join(racine, FICHIER_REFERENCE), 'utf8'));
  } catch {
    return null;
  }
}

// Lancé à la main : écrit la référence et dit ce qui a changé.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GUIDES } = await import('../lib/modele.mjs');
  const textes = lireGuides(GUIDES);
  const chemin = join(RACINE, FICHIER_REFERENCE);
  const changements = existsSync(chemin) ? controlerSecurite(lireReference() || { guides: {} }, textes) : [];
  const nouvelle = figer(textes);
  writeFileSync(chemin, `${JSON.stringify(nouvelle, null, 2)}\n`);
  for (const [g, liste] of Object.entries(nouvelle.guides)) console.log(`  · ${g} : ${liste.length} passage(s) de sécurité figé(s)`);
  if (changements.length) {
    console.log(`\n${changements.length} changement(s) par rapport à l'ancienne référence (à relire dans « git diff ${FICHIER_REFERENCE} ») :`);
    for (const c of changements) console.log(`  ↻ ${c.replace(/ : à valider par Oliv.*$/, '')}`);
  } else console.log('\nAucun changement par rapport à l\'ancienne référence.');
  console.log(`\n${FICHIER_REFERENCE} écrit.`);
}
