// Rendu des textes (guides de data/guides/, fiches, glossaire, lignes du mode Souder) en HTML,
// pour le site et le PDF : Markdown, encadrés d'Olu, images d'étape, marques entre crochets
// ([RELIRE …], [à vérifier …], [mesuré]…), espaces insécables, puis liens de glossaire.
import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lierTermes } from './glossaire.mjs';

const RACINE_RENDU = join(dirname(fileURLToPath(import.meta.url)), '..');

const PORTRAITS = {
  point: 'Olu montre du doigt',
  vigilant: 'Olu vigilant',
  travail: 'Olu au travail',
  loupe: 'Olu cherche, loupe en main',
  grave: 'Olu grave',
  content: 'Olu content',
};

const md = new MarkdownIt({ html: false, typographer: false });

md.use(container, 'olu', {
  validate: (p) => /^olu\s+\w+/.test(p.trim()),
  render: (tokens, idx) => {
    if (tokens[idx].nesting === 1) {
      const k = tokens[idx].info.trim().split(/\s+/)[1];
      const alt = PORTRAITS[k] || 'Olu';
      return `<aside class="olu"><img class="olu-portrait" src="/img/olu/${k}.png" alt="${alt}" width="96" height="119" loading="lazy"><div class="olu-texte"><b class="olu-nom">Olu</b>\n`;
    }
    return '</div></aside>\n';
  },
});

// Dimensions réelles d'un PNG (en-tête IHDR), pour que la page réserve la bonne hauteur.
function taillePng(profil, nom) {
  try {
    const b = readFileSync(join(RACINE_RENDU, 'source', 'n3u', profil, nom));
    return { l: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  } catch {
    return null;
  }
}

// Images d'étape : « etape-1-resistances-diodes.png » → WebP du profil, en 800 et 1600 px.
md.renderer.rules.image = (tokens, idx, options, env) => {
  const t = tokens[idx];
  const src = t.attrGet('src');
  const alt = md.utils.escapeHtml(t.content);
  if (/^[a-z0-9-]+\.png$/.test(src) && env.profil) {
    const base = `/img/${env.profil}/${src.replace(/\.png$/, '')}`;
    const dim = taillePng(env.profil, src);
    const h = dim ? Math.round((1600 * dim.h) / dim.l) : 618;
    return `<a class="image-etape" href="${base}-1600.webp"><img src="${base}-1600.webp" srcset="${base}-800.webp 800w, ${base}-1600.webp 1600w" sizes="(min-width: 900px) 860px, 100vw" alt="${alt}" loading="lazy" width="1600" height="${h}"></a>`;
  }
  return `<img src="${md.utils.escapeHtml(src)}" alt="${alt}" loading="lazy">`;
};

// Tableaux : enveloppe défilante pour les petits écrans.
md.renderer.rules.table_open = () => '<div class="tableau"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

// Marques entre crochets, dans l'ordre d'application. Le contenu d'une marque ne contient jamais
// de crochet : des marques imbriquées se résolvent donc de l'intérieur vers l'extérieur, en
// plusieurs passes, et les balises restent bien emboîtées.
const A_VENIR = (titre) => `<span class="a-venir"><span class="a-venir-t">${titre}</span> $1</span>`;
const MARQUES = [
  [/\s*\[RELIRE[^\][]*\]/g, ''],
  [/\[((?:ATTENTION )?(?:à vérifier|À VÉRIFIER|À CONFIRMER)[^\][]*)\]/g, '<mark class="a-verifier">$1</mark>'],
  [/\[((?:mesuré|simulé|estimé|calculé)[^\][]*)\]/g, '<span class="preuve">$1</span>'],
  [/<p>\[IMAGE ([^\][]*)\]<\/p>/g, '<figure class="a-venir bloc"><span class="a-venir-t">Image à venir</span> $1</figure>'],
  [/\[IMAGE ?([^\][]*)\]/g, A_VENIR('Image à venir')],
  [/\[PHOTO ?([^\][]*)\]/g, A_VENIR('Photo à venir')],
  [/\[À COMPLÉTER ?:? ?([^\][]*)\]/g, A_VENIR('À compléter')],
];

// Espace insécable avant « : ; ? ! » » et après « « » : la ponctuation ne part jamais seule à la
// ligne. Seul le texte est touché : ni les balises (adresses, attributs), ni le code.
function insecables(html) {
  let code = 0;
  return html
    .split(/(<[^>]+>)/)
    .map((seg) => {
      if (seg.startsWith('<')) {
        if (/^<(?:code|pre)\b/.test(seg)) code += 1;
        else if (/^<\/(?:code|pre)>/.test(seg)) code = Math.max(0, code - 1);
        return seg;
      }
      return code ? seg : seg.replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0');
    })
    .join('');
}

/**
 * Marques des textes, rendues pour l'élève :
 * - [RELIRE …] : marque de relecture pour l'enseignant, retirée du site et du PDF (un paragraphe
 *   qui ne contenait qu'elle disparaît avec elle) ;
 * - [à vérifier …], [À VÉRIFIER …], [À CONFIRMER …] : toujours visibles, surlignées ;
 * - [mesuré], [simulé], [estimé], [calculé] : étiquette de preuve, jamais retirée ;
 * - [PHOTO …], [IMAGE …], [À COMPLÉTER …] : emplacement « à venir », visible ; [IMAGE …] seule
 *   dans un paragraphe devient un grand cadre, au milieu d'une phrase une étiquette.
 * La casse compte : [Mesuré] ou [A VERIFIER] restent entre crochets (contrôlé par verifier).
 */
export function marquer(html) {
  let h = html;
  for (let passe = 0; passe < 4; passe++) {
    const avant = h;
    for (const [motif, remplacement] of MARQUES) h = h.replace(motif, remplacement);
    if (h === avant) break;
  }
  h = h
    .replace(/<p>\s*<\/p>\n?/g, '')
    .replace(/☐ ?/g, '<span class="case" aria-hidden="true"></span>')
    .replace(/<li>(\s*(?:<p>)?<span class="case")/g, '<li class="a-cocher">$1');
  return insecables(h);
}

/**
 * Texte d'un guide ou d'une fiche : Markdown, marques, puis un lien de glossaire sur chaque
 * occurrence de chaque terme (sur la première seulement pour un terme marqué « une_fois »).
 */
export function rendre(texte, profil) {
  return lierTermes(marquer(md.render(texte || '', { profil })));
}

/** Comme rendre(), sans lien automatique (textes du glossaire lui-même). */
export function rendreBrut(texte, profil) {
  return marquer(md.render(texte || '', { profil }));
}

/** Texte court (case, rôle, ligne de tableau) : mêmes liens de glossaire que rendre(). */
export function rendreLigne(texte) {
  return lierTermes(marquer(md.renderInline(texte || '')));
}

/** Comme rendreLigne(), sans lien automatique (textes du glossaire lui-même). */
export function rendreLigneBrut(texte) {
  return marquer(md.renderInline(texte || ''));
}
