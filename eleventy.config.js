import fs from 'node:fs';
import path from 'node:path';
import Image from '@11ty/eleventy-img';
import { PROFILS } from './lib/modele.mjs';
import { rendreLigne } from './lib/rendu.mjs';
import { lierTermes } from './lib/glossaire.mjs';

// Images de source/n3u/<profil>/ converties en WebP (800 et 1600 px) et publiées : seulement celles qu'une page
// affiche. Chaque ligne est un nom de fichier sans « .png », ou un motif. Pour afficher une autre image dans une
// page, ajoute une ligne ici (sinon « npm run verifier » signale une image manquante). Les autres images restent
// dans source/n3u/ (rien n'y est retiré), elles ne sont simplement pas publiées.
const IMAGES_CONVERTIES = [
  // Image de chaque étape, ouverture comprise (« etape-0-ouverture », « etape-1-resistances-diodes »…) :
  // guides, Souder, fiches, Cavaliers. Le motif laisse de côté « etape-<n>-a-reprendre » et « etape-<n>-polarite ».
  /^etape-\d+-(?!a-reprendre$|polarite$)/,
  // Guides : contrôles avant mise sous tension.
  'controles',
  // Guides : page « À reprendre ».
  'etape-1-a-reprendre',
  // Page Cavaliers.
  'carte-terminee-dessus',
  // Pas encore affichées, donc pas converties : « etape-2-a-reprendre » à « etape-8-a-reprendre »,
  // « etape-<n>-polarite », « carte-terminee ».
];
const estConvertie = (nom) => IMAGES_CONVERTIES.some((m) => (typeof m === 'string' ? m === nom : m.test(nom)));

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'src/assets/img': 'img' });
  eleventyConfig.addPassthroughCopy({ 'src/assets/css': 'css' });
  eleventyConfig.addPassthroughCopy({ 'src/assets/js': 'js' });
  eleventyConfig.addPassthroughCopy({ 'source/n3u/couleurs-resistances.svg': 'img/couleurs-resistances.svg' });
  eleventyConfig.addPassthroughCopy({ 'deploy/.htaccess': '.htaccess' });
  eleventyConfig.addPassthroughCopy({ 'node_modules/alpinejs/dist/cdn.min.js': 'js/alpine.min.js' });
  // Mode Explorer (3D) : model-viewer et son décodeur meshopt sont servis par le site (pas de CDN).
  // meshopt_decoder.cjs est un script « classique » (UMD) : model-viewer le charge par balise <script>.
  eleventyConfig.addPassthroughCopy({ 'node_modules/@google/model-viewer/dist/model-viewer.min.js': 'js/model-viewer.min.js' });
  eleventyConfig.addPassthroughCopy({ 'node_modules/meshoptimizer/meshopt_decoder.cjs': 'js/meshopt_decoder.js' });
  for (const p of PROFILS) eleventyConfig.addPassthroughCopy({ [`source/n3u/${p}/n3u-${p}.glb`]: `modeles/n3u-${p}.glb` });
  const polices = {
    cabin: ['400-normal', '400-italic', '600-normal', '700-normal'],
    raleway: ['500-normal', '700-normal', '800-normal'],
  };
  for (const [famille, graisses] of Object.entries(polices)) {
    for (const g of graisses) {
      const f = `${famille}-latin-${g}.woff2`;
      eleventyConfig.addPassthroughCopy({ [`node_modules/@fontsource/${famille}/files/${f}`]: `polices/${f}` });
    }
  }

  // Images d'étape : PNG 3168 px de n3_firmwires → WebP 800 et 1600 px (liste IMAGES_CONVERTIES en tête de fichier).
  // Une image déjà convertie dans _site n'est pas refaite.
  eleventyConfig.on('eleventy.before', async ({ directories }) => {
    for (const p of PROFILS) {
      const dir = path.join('source/n3u', p);
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.png') && estConvertie(path.basename(x, '.png')))) {
        await Image(path.join(dir, f), {
          widths: [800, 1600],
          formats: ['webp'],
          outputDir: path.join(directories.output, 'img', p),
          urlPath: `/img/${p}/`,
          filenameFormat: (id, src, width, format) => `${path.basename(f, '.png')}-${width}.${format}`,
        });
      }
    }
  });

  // Glossaire : les mots définis sont liés dans tout le contenu des pages (<main>), pas seulement dans les textes des guides
  // (accueil, Souder, Explorer, fiches, composants…). Pas sur /glossaire/ (les entrées se renvoient déjà entre elles).
  eleventyConfig.addTransform('glossaire', (contenu, sortie) => {
    if (!sortie || !sortie.endsWith('.html') || sortie.includes('/glossaire/')) return contenu;
    return contenu.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (_, a, b, c) => a + lierTermes(b) + c);
  });
  eleventyConfig.addFilter('ligne', (t) => rendreLigne(t));
  // Révision de la carte comme elle s'écrit partout (« 0.3.0 » dans les données → « 0.3 » ; « 0.3.1 » reste « 0.3.1 »).
  eleventyConfig.addFilter('revision', (v) => String(v).replace(/^(\d+\.\d+)\.0$/, '$1'));
  // Poids maximal d'un PDF, annoncé à côté des liens ; scripts/controles/publication.mjs vérifie que c'est vrai.
  eleventyConfig.addGlobalData('plafondPdfMo', 4);
  // Encadrés d'Olu d'un texte rendu (consignes visibles en tête d'étape du mode Souder).
  eleventyConfig.addFilter('olus', (html) => (String(html).match(/<aside class="olu">[\s\S]*?<\/aside>/g) || []).join('\n'));
  eleventyConfig.addFilter('json', (v) => JSON.stringify(v).replace(/</g, '\\u003c'));
  eleventyConfig.addWatchTarget('data/');
  eleventyConfig.addWatchTarget('lib/');

  return {
    dir: { input: 'src', output: '_site', includes: '_includes', data: '_data' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  };
}
