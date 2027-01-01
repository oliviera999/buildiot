// Contrôles de la publication (lancés par scripts/verifier.mjs) :
//  1. deploy/.htaccess : cache des fichiers de texte, page 404, formulaires.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export default function ({ RACINE, SITE, err, info }) {
  // ---- 1. deploy/.htaccess ----
  const htaccess = readFileSync(join(RACINE, 'deploy', '.htaccess'), 'utf8');
  // Fichiers à nom fixe qui vont ensemble (page, style, script, données) : toujours revalidés, sinon une page
  // neuve peut tourner avec un ancien script après une publication.
  const blocs = [...htaccess.matchAll(/<FilesMatch "([^"]+)">\s*Header set Cache-Control "([^"]+)"/g)];
  for (const ext of ['html', 'css', 'js', 'json', 'txt']) {
    const bloc = blocs.find(([, motif]) => new RegExp(motif).test(`fichier.${ext}`));
    if (!bloc) err(`publication : deploy/.htaccess n'a aucune règle de cache pour les fichiers .${ext}`);
    else if (bloc[2] !== 'no-cache') err(`publication : deploy/.htaccess : les .${ext} doivent être en « no-cache » (trouvé : « ${bloc[2]} »)`);
  }
  if (!/^ErrorDocument 404 \/404\.html$/m.test(htaccess)) err('publication : deploy/.htaccess ne déclare pas « ErrorDocument 404 /404.html »');
  if (existsSync(SITE) && !existsSync(join(SITE, '404.html'))) err('publication : _site/404.html absent (page d\'erreur du site)');
  const csp = (htaccess.match(/Content-Security-Policy "([^"]+)"/) || [])[1] || '';
  const formulaires = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('form-action'));
  if (formulaires !== "form-action 'self'") err(`publication : la CSP doit garder « form-action 'self' » (trouvé : « ${formulaires || 'rien'} »)`);
  info('publication : .htaccess : pages, styles, scripts et données revalidés à chaque visite ; page 404 déclarée');
}
