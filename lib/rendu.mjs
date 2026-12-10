// Rendu des textes des guides (Markdown de data/guides/) en HTML, pour le site et le PDF.
import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lierTermes } from './glossaire.mjs';

const RACINE_RENDU = join(dirname(fileURLToPath(import.meta.url)), '..');

export const PORTRAITS = {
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

/**
 * Marques des guides, rendues pour l'élève :
 * - [RELIRE …] : marque de relecture pour l'enseignant, retirée du site et du PDF ;
 * - [à vérifier …], [À VÉRIFIER …], [À CONFIRMER …] : toujours visibles, surlignées ;
 * - [mesuré], [simulé], [estimé], [calculé] : étiquette de preuve, jamais retirée ;
 * - [PHOTO …], [IMAGE …], [À COMPLÉTER …] : emplacement « à venir », visible.
 */
export function marquer(html) {
  return html
    .replace(/\s*\[RELIRE[^\]]*\]/g, '')
    .replace(/\[((?:ATTENTION )?(?:à vérifier|À VÉRIFIER|À CONFIRMER)[^\]]*)\]/g, '<mark class="a-verifier">$1</mark>')
    .replace(/\[((?:mesuré|simulé|estimé|calculé)[^\]]*)\]/g, '<span class="preuve">$1</span>')
    .replace(/<p>\[IMAGE ([^\]]*)\]<\/p>/g, '<figure class="a-venir bloc"><span class="a-venir-t">Image à venir</span> $1</figure>')
    .replace(/\[PHOTO ?([^\]]*)\]/g, '<span class="a-venir"><span class="a-venir-t">Photo à venir</span> $1</span>')
    .replace(/\[À COMPLÉTER ?:? ?([^\]]*)\]/g, '<span class="a-venir"><span class="a-venir-t">À compléter</span> $1</span>')
    .replace(/☐ ?/g, '<span class="case" aria-hidden="true"></span>')
    .replace(/<li>(\s*(?:<p>)?<span class="case")/g, '<li class="a-cocher">$1');
}

/** Texte d'un guide ou d'une fiche : Markdown, marques, puis un lien de glossaire sur la première occurrence de chaque terme. */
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
