// Contrôles du contenu des guides (audit : CON-01, SOC-02, CON-11). Chargé par scripts/verifier.mjs.
// Bloquants (err) :
//  - une marque [RELIRE …] est retirée du site et du PDF avec tout ce qui est DANS ses crochets. Un complément
//    écrit après la marque (« [RELIRE OLIV] pour les rôles. ») reste donc affiché à l'élève, sans sa marque :
//    il doit entrer dans les crochets (« [RELIRE OLIV : pour les rôles] ») ;
//  - le texte d'une page de guide construite ne garde aucun crochet : une étiquette connue est rendue en
//    pastille et perd ses crochets. Un crochet qui reste est une étiquette mal écrite, ou une note de
//    fabrication qui n'a rien à faire sous les yeux de l'élève ;
//  - la colonne « Laissé vide » de l'ouverture d'un guide cite chaque pièce que ce profil ne pose pas alors
//    qu'un autre profil la pose (audit CON-13) : sinon l'élève cherche une pièce qu'il n'a pas à poser.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDES, developperRefs, tableaux } from '../../lib/modele.mjs';

// Lignes laissées telles quelles en attendant une décision d'Oliv (audit CON-02 : la liste des pièces
// d'alimentation est-elle validée ?). La phrase affichée dépend de sa réponse, et la première ligne est dans un
// passage de sécurité : on n'y touche pas sans lui. Retirer une ligne d'ici dès que le guide est corrigé.
export const EN_ATTENTE_OLIV = [
  { guide: 'commun', debut: '[RELIRE OLIV] La liste ci-dessous est une proposition à valider.' },
  { guide: 'msp1', debut: "[RELIRE OLIV] La colonne « touche à l'alimentation » reprend la liste du Guide commun (section 8), à valider." },
];

const MOTIFS = [
  // marque suivie d'un mot en minuscule : « [RELIRE OLIV] pour les rôles. »
  [/\[RELIRE[^\]]*\][ \t]+\p{Ll}[^.\n]*\.?/u, 'suite en minuscule'],
  // marque qui porte sur tout un passage : « [RELIRE POLARITÉ — OPUS] Toute cette étape. »
  [/\[RELIRE[^\]]*\][ \t]+Toute cette (?:étape|section)\./, 'portée de la marque'],
  // note pour l'enseignant dans la phrase qui suit la marque : « [RELIRE OLIV] Liste de départ, à compléter… »
  [/\[RELIRE[^\]]*\][ \t]+[^.\[\n]*(?<!\p{L})à (?:valider|compléter)(?!\p{L})[^.\n]*\.?/u, 'note « à valider » ou « à compléter »'],
];

/** Compléments de relecture écrits hors des crochets de leur marque : [{ ligne, extrait, motif }]. */
export function complementsHorsCrochets(md) {
  const out = [];
  md.split('\n').forEach((texte, i) => {
    for (const [re, motif] of MOTIFS) {
      const m = texte.match(new RegExp(re.source, re.flags + 'g'));
      for (const extrait of m || []) out.push({ ligne: i + 1, extrait, motif });
      if (m) break; // un seul signalement par ligne
    }
  });
  return out;
}

const PREUVE = /^\[(?:ATTENTION )?(?:à vérifier|à confirmer|mesuré|simulé|estimé|calculé)/i;

/** Crochets restés dans le texte d'une page : [{ brut, nature }]. */
export function crochetsBruts(texte) {
  return [...texte.matchAll(/\[[^\[\]\n]{0,80}\]?|\]/g)].map((m) => {
    const brut = m[0].trim();
    let nature = 'crochet inconnu (note à retirer du texte, ou à écrire en marque [RELIRE — …])';
    if (/^\[(?:IMAGE|PHOTO|À COMPLÉTER|RELIRE)/.test(brut)) nature = 'marqueur non rendu (mal placé ou mal fermé)';
    else if (PREUVE.test(brut)) nature = 'étiquette de preuve non rendue (autre casse que [mesuré], [simulé], [estimé], [calculé], [à vérifier …])';
    else if (brut === ']') nature = 'crochet fermant seul';
    return { brut, nature };
  });
}

/** Pièces laissées vides sur un profil, posées sur un autre, et absentes de la colonne « Laissé vide » de l'ouverture. */
export function oubliesLaisseVide(profil, poseesAilleurs) {
  const cites = new Set();
  for (const t of tableaux(profil.ouverture?.md || '')) {
    const i = t.entetes.findIndex((h) => /^Laissé vide/.test(h));
    if (i >= 0) for (const l of t.lignes) for (const r of developperRefs(l[i] || '')) cites.add(r);
  }
  return profil.nonPoses.filter((r) => poseesAilleurs.has(r) && !cites.has(r));
}

const texteBrut = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#91;/g, '[')
    .replace(/&#93;/g, ']');

export default function controleContenu({ modele, RACINE, SITE, err, avert, info }) {
  let attente = 0;
  // Une pièce posée sur aucun profil (JP2 à JP4, JP11, J35, A2) n'est pas exigée ici : ce qu'en dire est à décider avec Oliv.
  const posees = new Set(modele.profils.flatMap((p) => Object.keys(p.pieces)));
  for (const p of modele.profils) {
    const oublies = oubliesLaisseVide(p, posees);
    if (oublies.length) err(`${p.id}.md : colonne « Laissé vide » de l'ouverture incomplète, il manque ${oublies.join(', ')} (non posé sur ce profil, posé sur un autre)`);
  }
  for (const g of GUIDES) {
    const md = readFileSync(join(RACINE, 'data', 'guides', `${g}.md`), 'utf8');
    for (const c of complementsHorsCrochets(md)) {
      if (EN_ATTENTE_OLIV.some((x) => x.guide === g && c.extrait.startsWith(x.debut))) { attente += 1; continue; }
      err(`${g}.md:${c.ligne} : complément de relecture hors des crochets (${c.motif}), il s'affiche à l'élève : « ${c.extrait.slice(0, 90)} ». L'écrire dans la marque : [RELIRE … : complément]`);
    }
    for (const x of EN_ATTENTE_OLIV.filter((x) => x.guide === g && !md.includes(x.debut))) {
      avert(`contenu : l'exception « ${x.debut.slice(0, 60)}… » (${g}) ne sert plus : la retirer de EN_ATTENTE_OLIV dans scripts/controles/contenu.mjs`);
    }

    const page = join(SITE, 'guide', g, 'index.html');
    if (!existsSync(page)) continue; // déjà signalé par verifier.mjs
    for (const c of crochetsBruts(texteBrut(readFileSync(page, 'utf8')))) {
      err(`/guide/${g}/ : crochet affiché tel quel à l'élève : « ${c.brut.slice(0, 90)} » : ${c.nature}`);
    }
  }
  info(`contenu : aucun complément de relecture hors crochets, aucun crochet brut dans les ${GUIDES.length} guides, colonnes « Laissé vide » complètes (${attente} ligne(s) en attente d'une décision d'Oliv, tolérée(s))`);
}
