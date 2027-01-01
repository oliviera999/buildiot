// Outils communs aux tests navigateur (le motif « tests/*.test.mjs » de « npm test » ne prend pas ce fichier).
// Un seul serveur local pour tous : il sert le site construit (_site/) avec la CSP réelle de
// deploy/.htaccess, lue dans le fichier et jamais recopiée. Une ressource que la CSP refuserait en
// production est donc refusée aussi pendant les tests.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export { PROFILS, GUIDES } from '../lib/modele.mjs';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = join(RACINE, '_site');
/** La politique de sécurité du site publié (deploy/.htaccess). */
export const CSP = readFileSync(join(RACINE, 'deploy/.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];

export const TELEPHONE = { width: 390, height: 844 };
export const ORDINATEUR = { width: 1280, height: 800 };

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.glb': 'model/gltf-binary',
};

/**
 * Lance le serveur du site construit sur un port libre.
 * csp : false pour servir sans politique de sécurité (rare : à justifier dans le test).
 * Rend { base, fermer } : l'adresse de base (« http://localhost:<port> ») et de quoi l'arrêter.
 * Une adresse inconnue répond 404 avec la page /404.html du site, comme le serveur publié.
 */
export async function demarrerServeur({ csp = true } = {}) {
  const enTetes = (f) => ({ 'content-type': TYPES[extname(f)] || 'application/octet-stream', ...(csp ? { 'content-security-policy': CSP } : {}) });
  const serveur = createServer(async (req, res) => {
    let f = join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
      const contenu = await readFile(f);
      res.writeHead(200, enTetes(f));
      res.end(contenu);
    } catch {
      const page404 = join(SITE, '404.html');
      const contenu = await readFile(page404).catch(() => null);
      res.writeHead(404, contenu ? enTetes(page404) : {});
      res.end(contenu || undefined);
    }
  });
  await new Promise((r) => serveur.listen(0, r));
  return {
    base: `http://localhost:${serveur.address().port}`,
    fermer: () => new Promise((r) => { serveur.closeAllConnections?.(); serveur.close(r); }),
  };
}
