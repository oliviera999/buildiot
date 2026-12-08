import fs from 'node:fs';
import path from 'node:path';
import Image from '@11ty/eleventy-img';
import { PROFILS } from './lib/modele.mjs';
import { rendreLigne } from './lib/rendu.mjs';

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'src/assets/img': 'img' });
  eleventyConfig.addPassthroughCopy({ 'src/assets/css': 'css' });
  eleventyConfig.addPassthroughCopy({ 'src/assets/js': 'js' });
  eleventyConfig.addPassthroughCopy({ 'deploy/.htaccess': '.htaccess' });
  eleventyConfig.addPassthroughCopy({ 'node_modules/alpinejs/dist/cdn.min.js': 'js/alpine.min.js' });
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

  // Images d'étape : PNG 3168 px de n3_firmwires → WebP 800 et 1600 px (mis en cache).
  eleventyConfig.on('eleventy.before', async ({ directories }) => {
    for (const p of PROFILS) {
      const dir = path.join('source/n3u', p);
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.png'))) {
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

  eleventyConfig.addFilter('ligne', (t) => rendreLigne(t));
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
