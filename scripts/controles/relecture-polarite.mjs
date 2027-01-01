// Chantier P — relecture des marques de polarité et ordre des contrôles C8 / C9.
// Rapport : docs/rapports/relecture-polarite.md
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDES } from '../../lib/modele.mjs';

// Nombre de marques [RELIRE POLARITÉ …] après la relecture du 09/12/2026. Aucune marque ne se
// retire sans décision d'Oliv : le décompte ne doit jamais baisser.
const MINIMUM = { commun: 4, msp1: 7, n3pp: 8, 'ffp5cs-230v': 9, 'ffp5cs-12v': 11 };
const ORDRE = /C1 à C7[^.]*débranchée[^.]*C8 et C9[^.]*branchée[^.]*surveillance/;

export default function ({ RACINE, err, info }) {
  const lire = (g) => readFileSync(join(RACINE, 'data', 'guides', `${g}.md`), 'utf8');
  let total = 0;
  // La liste des guides vient de lib/modele.mjs (donc de data/profils.yml).
  for (const g of GUIDES) {
    const min = MINIMUM[g];
    if (min === undefined) { err(`${g} : nombre minimum de marques [RELIRE POLARITÉ…] inconnu (l'ajouter à MINIMUM dans scripts/controles/relecture-polarite.mjs)`); continue; }
    const md = lire(g);
    const n = (md.match(/\[RELIRE POLARITÉ[^\]]*\]/g) || []).length;
    total += n;
    if (n < min) err(`${g} : ${n} marque(s) [RELIRE POLARITÉ…], il en faut au moins ${min} (aucune ne se retire sans Oliv)`);

    // Ordre des contrôles : précisé dans l'encadré « Consigne » des contrôles de chaque guide.
    const consigne = [...md.matchAll(/:::olu grave\n([\s\S]*?)\n:::/g)].map((m) => m[1]).find((t) => /C1 à C9/.test(t));
    if (!consigne) err(`${g} : encadré « Consigne … C1 à C9 » introuvable`);
    else if (!ORDRE.test(consigne)) err(`${g} : l'encadré des contrôles ne précise plus l'ordre (C1 à C7 débranchée, puis C8 et C9 branchée sous surveillance)`);
  }

  const commun = lire('commun');
  // Le motif lu par lib/modele.mjs (« **Cn. Titre.** ☐ … ») doit rester intact pour les neuf contrôles.
  for (let i = 1; i <= 9; i++) {
    if (!new RegExp(`^\\*\\*C${i}\\. [^*]+\\*\\*`, 'm').test(commun)) err(`commun : contrôle C${i} introuvable au format « **C${i}. Titre.** »`);
  }
  if (!/^\*\*C8\. [^*]+\*\* Seulement quand C1 à C7 sont tous cochés/m.test(commun)) err('commun : C8 ne rappelle plus que C1 à C7 sont cochés avant');
  if (!/^\*\*Dans quel ordre\.\*\*/m.test(commun)) err('commun : paragraphe « Dans quel ordre » absent de la section 7');

  // D9 n'a pas de lettre K sur la carte (empreinte D_DO-41_SOD81_P5.08mm_Vertical_AnodeUp : cercle + « A »).
  const g12 = lire('ffp5cs-12v');
  if (/marque K de D9/.test(g12)) err('ffp5cs-12v : le guide demande encore la « marque K de D9 », absente de la sérigraphie');
  if (!/D9, posée debout, n'a pas de lettre K/.test(commun)) err('commun : la note « D9 n\'a pas de lettre K » a disparu de la section 5.1');

  info(`relecture polarité : ${total} occurrence(s) de [RELIRE POLARITÉ…] conservées, ordre C1-C7 puis C8-C9 précisé dans les ${GUIDES.length} guides`);
}
