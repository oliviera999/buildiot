// Connexion ForêtMap et synchronisation de l'avancement (J4), dans un vrai navigateur.
// L'API de ForêtMap est simulée par une route Playwright : aucun appel réseau réel.
// Le site est servi avec la politique de sécurité (CSP) de production, lue dans deploy/.htaccess :
// toute violation fait échouer le test.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { chromium } from 'playwright';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const API = 'https://foretmap.olution.info';
const PUBLIE = 'https://buildiot.olution.info';
const JETON = 'jeton-de-test.ne-doit-jamais-etre-range.0123456789';
const CSP = (readFileSync(join(RACINE, 'deploy/.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/) || [])[1];
let serveur, base, navigateur;

// Fichier du site pour un chemin d'adresse (null s'il n'existe pas).
async function fichier(chemin) {
  let f = join(SITE, decodeURIComponent(chemin));
  try {
    if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
    return { type: TYPES[extname(f)] || 'application/octet-stream', corps: await readFile(f) };
  } catch {
    return null;
  }
}

before(async () => {
  assert.ok(CSP, 'CSP lue dans deploy/.htaccess');
  serveur = createServer(async (req, res) => {
    const f = await fichier(new URL(req.url, 'http://x').pathname);
    if (!f) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': f.type, 'content-security-policy': CSP });
    res.end(f.corps);
  });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** API ForêtMap simulée : état modifiable par le test, requêtes consignées.
 *  delai  : { '/chemin': ms } retarde la réponse ;
 *  forcer : (req, url) => { status, body, type } | 'muet' (jamais de réponse) | null (réponse normale) ;
 *  apresLecture : appelé une fois juste après la lecture d'un avancement (un autre appareil écrit à ce moment). */
function simulerApi(ctx, api) {
  ctx.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const origine = req.headers().origin || base;
    const cors = {
      'access-control-allow-origin': origine,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'Authorization, Content-Type',
      'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
    };
    if (!api.enLigne) return route.abort('connectionrefused');
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const p = url.pathname;
    api.requetes.push({ methode: req.method(), chemin: p, auth: req.headers().authorization || null });
    if (api.delai[p]) await new Promise((r) => setTimeout(r, api.delai[p]));
    const json = (status, corps) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(corps) }).catch(() => {});
    if (api.forcer) {
      const f = await api.forcer(req, url);
      if (f === 'muet') return; // la requête reste sans réponse
      if (f) return route.fulfill({ status: f.status, headers: { ...cors, 'content-type': f.type || 'application/json' }, body: typeof f.body === 'string' ? f.body : JSON.stringify(f.body) }).catch(() => {});
    }
    const autorise = req.headers().authorization === `Bearer ${JETON}` && api.connecte;
    const session = () => ({ connecte: true, jeton: JETON, expireDans: api.expireDans, utilisateur: { prenom: 'Camille', enseignant: api.enseignant } });
    if (p === '/api/auth/google/start') {
      api.depart = url;
      if (!api.mfa) api.connecte = true;
      return route.fulfill({ status: 302, headers: { location: `${base}/#foretmap=${api.mfa ? 'code' : 'connecte'}` } });
    }
    if (p === '/api/buildiot/etat') return json(200, { ok: true, v: 1, google: api.google });
    if (p === '/api/buildiot/session' && req.method() === 'POST') return json(200, api.connecte ? session() : { connecte: false });
    if (p === '/api/buildiot/session' && req.method() === 'DELETE') {
      api.connecte = false;
      return json(200, { ok: true });
    }
    if (p === '/api/buildiot/session/code') {
      // Comme ForêtMap : un code ne sert qu'une fois.
      if (JSON.parse(req.postData() || '{}').code !== '123456' || api.codeUtilise) return json(401, { error: 'Code incorrect ou déjà utilisé', code: 'MFA_CODE_INVALID' });
      api.codeUtilise = true;
      api.connecte = true;
      return json(200, session());
    }
    const m = p.match(/^\/api\/buildiot\/avancement\/([^/]+)\/([^/]+)$/);
    if (m) {
      if (!autorise) return json(401, { error: 'Connexion requise' });
      const cle = `${decodeURIComponent(m[1])}:${decodeURIComponent(m[2])}`;
      if (req.method() === 'GET') {
        const corps = { etat: api.cartes[cle] || null };
        const suite = api.apresLecture;
        api.apresLecture = null;
        if (suite) suite(); // l'autre appareil écrit juste après cette lecture
        return json(200, corps);
      }
      const etat = JSON.parse(req.postData()).etat;
      api.puts.push(etat);
      // Comme ForêtMap : plus de 2 minutes d'avance sur l'horloge du serveur, refus.
      if (Date.parse(etat.maj) > Date.now() + 120000) return json(400, { error: 'horloge de l’appareil trop en avance' });
      const garde = api.cartes[cle];
      if (garde && garde.maj >= etat.maj) return json(409, { applique: false, etat: garde });
      api.cartes[cle] = etat;
      return json(200, { applique: true, etat });
    }
    if (p === '/api/buildiot/cartes') {
      if (!autorise) return json(401, { error: 'Connexion requise' });
      if (!api.enseignant) return json(403, { error: 'Permission insuffisante' });
      return json(200, { cartes: Object.values(api.cartes).map((etat) => ({ profil: etat.profil, carte: etat.carte, maj: etat.maj, etat })).reverse() });
    }
    return json(404, { error: 'Introuvable' });
  });
  return api;
}
const nouvelleApi = (options = {}) => ({
  enLigne: true, connecte: false, enseignant: false, mfa: false, google: true, expireDans: 3600,
  cartes: {}, requetes: [], puts: [], depart: null, delai: {}, forcer: null, apresLecture: null, codeUtilise: false,
  ...options,
});

/** Une page dans un navigateur neuf (un « appareil »).
 *  porte: false  → pas de porte de test (copie locale ordinaire) ;
 *  api           → API simulée partagée avec un autre appareil ;
 *  horloge: true → horloge pilotée par le test (p.clock.fastForward), pour ne pas attendre pour de vrai ;
 *  contexte      → options du contexte Playwright. */
async function page(t, { porte = true, api, horloge = false, contexte = {}, ...options } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, ...contexte });
  api = simulerApi(ctx, api || nouvelleApi(options));
  // Porte d'entrée des tests : hors du site publié, compte.js n'appelle l'API que si on la lui donne.
  if (porte) await ctx.addInitScript((api) => (window.__buildiotApi = api), API);
  const p = await ctx.newPage();
  if (horloge) await p.clock.install();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) erreurs.push(m.text());
  });
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript, aucune violation de la CSP');
    await ctx.close();
  });
  return { p, api, ctx };
}

const barre = (p) => p.locator('.barre-prog').innerText();
const attendre = async (cond, ms = 6000) => {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await cond()) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
};
const barreA = (p, n) => attendre(async () => new RegExp(`^${n}/`).test(await barre(p).catch(() => '')));
// Le jeton ne doit apparaître nulle part : adresse, historique, stockages, cookies du site.
async function jetonNullePart(p) {
  assert.ok(!p.url().includes(JETON) && !p.url().includes('foretmap='), `adresse propre : ${p.url()}`);
  const ranges = await p.evaluate(() => {
    const out = [document.cookie, location.href];
    for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) out.push(s.key(i), s.getItem(s.key(i)));
    return out.join('\n');
  });
  assert.ok(!ranges.includes(JETON), 'jeton absent de localStorage, sessionStorage et des cookies');
}
const etatCarte = (extra = {}) => ({ v: 1, profil: 'msp1', carte: '7', depart: true, entree: null, posees: [], pasRecues: [], controles: {}, maj: new Date().toISOString(), ...extra });
const ilYA = (ms) => new Date(Date.now() - ms).toISOString();
const donneesSouder = (id) => JSON.parse(readFileSync(join(SITE, 'souder', id, 'index.html'), 'utf8').match(/id="donnees-souder">([\s\S]*?)<\/script>/)[1]);
const donneesCartes = () => JSON.parse(readFileSync(join(SITE, 'compte/cartes/index.html'), 'utf8').match(/id="donnees-cartes">([\s\S]*?)<\/script>/)[1]);
const refsDe = (d) => d.etapes.flatMap((e) => e.lots.flatMap((l) => l.refs));
const trier = (t) => [...t].sort();
const memesPieces = (a, b, message) => assert.deepEqual(trier(a), trier(b), message);
// Pièces du guide msp1, dans l'ordre : les 3 premières (un lot chacune), et 30 autres plus loin.
const MSP1 = () => refsDe(donneesSouder('msp1'));
const TROIS = () => MSP1().slice(0, 3);
const TRENTE = () => MSP1().slice(20, 50);
// État gardé par ce navigateur, et geste « poser le premier lot affiché » (rend les pièces posées).
const ici = (p, cle = 'buildiot:v1:msp1:7') => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), cle);
async function poser(p, rang = 0) {
  const avant = ((await ici(p)) || { posees: [] }).posees;
  await p.locator('.lots .lot button.btn.grand').nth(rang).click();
  return (await ici(p)).posees.filter((r) => !avant.includes(r));
}
// Attend que la synchronisation soit au repos : ce qui attendait est parti, l'échange en cours est fini.
const repos = (p) => p.evaluate(() => window.Avancement.vider());
const temoin = (p) => p.locator('#connexion').getAttribute('data-sync');
const nbEnvois = (api) => api.requetes.filter((r) => r.methode === 'PUT').length;
const premierPlan = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
// Horloge de l'appareil décalée (en avance si positif, en retard si négatif) ; celle du serveur simulé est juste.
const decalerHorloge = (p, ms) =>
  p.addInitScript((ms) => {
    const vraie = Date.now.bind(Date);
    const D = Date;
    window.__avance = ms;
    window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [vraie() + window.__avance]));
      }
      static now() {
        return vraie() + window.__avance;
      }
    };
  }, ms);
// avancement.js chargé sans navigateur : ses fonctions pures (fusionner, bilan, normaliser).
function avancementSansNavigateur() {
  const rien = { addEventListener() {} };
  const ctx = { window: { ...rien }, document: { ...rien }, localStorage: {}, CustomEvent: class {}, console };
  vm.runInNewContext(readFileSync(join(SITE, 'js', 'avancement.js'), 'utf8'), ctx);
  return ctx.window.Avancement;
}

// ====================================================================================
// Connexion
// ====================================================================================

test('hors du site publié (copie locale) : aucune requête vers ForêtMap, bouton masqué', async (t) => {
  const { p, api } = await page(t, { porte: false });
  const vues = [];
  p.on('request', (r) => {
    if (r.url().startsWith(API)) vues.push(r.url());
  });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await poser(p);
  await p.goto(`${base}/compte/cartes/`);
  await p.getByText("Le service ForêtMap ne répond pas").waitFor();
  assert.deepEqual(vues, [], 'aucune requête');
  assert.equal(api.requetes.length, 0);
  assert.equal(await p.locator('#connexion').isVisible(), false);
});

test('API injoignable : bouton masqué, mode Souder intact hors connexion', async (t) => {
  const { p } = await page(t, { enLigne: false });
  const refusee = p.waitForEvent('requestfailed', (r) => r.url().endsWith('/api/buildiot/etat'));
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await poser(p);
  assert.match(await barre(p), /^1\//);
  await refusee; // l'API a été essayée, sans réponse
  assert.equal(await p.locator('#connexion').isVisible(), false, 'bouton masqué');
  await p.reload();
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^1\//, 'avancement gardé dans le navigateur');
  assert.ok(await p.evaluate(() => !!localStorage.getItem('buildiot:v1:msp1:7')), 'clé buildiot:v1:<profil>:<carte> inchangée');
  assert.equal(await p.locator('#connexion').isVisible(), false, 'bouton toujours masqué');
});

test('API disponible, non connecté : bouton visible, rien n’est envoyé', async (t) => {
  const { p, api } = await page(t, { horloge: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await poser(p);
  // Dix secondes plus tard (horloge du test), tout ce qui devait partir serait parti.
  await p.clock.fastForward(10000);
  await repos(p);
  assert.equal(api.puts.length, 0, 'aucun envoi sans connexion');
  assert.ok(!api.requetes.some((r) => r.auth), 'aucun jeton envoyé');
  assert.ok(!api.requetes.some((r) => r.chemin.includes('/avancement/')), 'aucune lecture non plus');
});

test('connexion par ForêtMap : retour sur la page de départ, jeton en mémoire seulement', async (t) => {
  const { p, api } = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).click();
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  assert.equal(api.depart.searchParams.get('mode'), 'student');
  assert.equal(api.depart.searchParams.get('return_origin'), base);
  assert.equal(new URL(p.url()).pathname, '/souder/msp1/');
  assert.equal(new URL(p.url()).searchParams.get('carte'), '7');
  assert.equal(await p.getByRole('link', { name: 'Cartes' }).isVisible(), false, 'lien enseignant masqué pour un élève');
  await jetonNullePart(p);
  // Déconnexion : le bouton revient.
  await p.getByRole('button', { name: 'Se déconnecter' }).click();
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  assert.ok(await attendre(() => api.requetes.some((r) => r.methode === 'DELETE' && r.chemin === '/api/buildiot/session')));
  await p.locator('[data-message]', { hasText: 'Déconnecté' }).waitFor();
  await jetonNullePart(p);
});

test('élève déjà connecté : le bouton « Se connecter » n’apparaît jamais, même si ForêtMap est lent (CPT-06)', async (t) => {
  const { p } = await page(t, { connecte: true, delai: { '/api/buildiot/session': 600 } });
  // Note chaque instant où le bloc montrerait le bouton « Se connecter ».
  await p.addInitScript(() => {
    window.__boutonVu = false;
    document.addEventListener('DOMContentLoaded', () => {
      const bloc = document.getElementById('connexion');
      const voir = () => {
        if (!bloc.hidden && !bloc.querySelector('[data-hors]').hidden) window.__boutonVu = true;
      };
      new MutationObserver(voir).observe(bloc, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
    });
  });
  await p.goto(`${base}/imprimer/`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  assert.equal(await p.evaluate(() => window.__boutonVu), false, 'bouton jamais affiché');
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), false);
});

test('ForêtMap sans connexion Google (google: false) et sans session : rien à proposer, bloc masqué', async (t) => {
  const { p, api } = await page(t, { google: false });
  await p.goto(`${base}/imprimer/`);
  assert.ok(await attendre(async () => (await p.locator('#connexion').getAttribute('data-vue')) === 'hors'), 'session demandée, pas de session');
  assert.ok(api.requetes.some((r) => r.chemin === '/api/buildiot/session'));
  assert.equal(await p.locator('#connexion').isVisible(), false);
});

test('double authentification : code demandé sur le site, puis connecté', async (t) => {
  const { p } = await page(t, { mfa: true });
  await p.goto(`${base}/imprimer/`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).click();
  const champ = p.getByLabel('Code de double authentification');
  await champ.waitFor();
  assert.equal(new URL(p.url()).pathname, '/imprimer/');
  await champ.fill('000000');
  await p.getByRole('button', { name: 'Valider' }).click();
  await p.locator('[data-message]', { hasText: 'Code incorrect' }).waitFor();
  await champ.fill('123456');
  await p.getByRole('button', { name: 'Valider' }).click();
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  // Une fois connecté, le message du code refusé ne reste pas sous le prénom (CPT-11).
  assert.equal(await p.locator('[data-message]').isVisible(), false, 'plus de message après la connexion');
  await jetonNullePart(p);
});

test('double appui sur « Valider » : le code ne part qu’une fois, aucun message d’erreur (CPT-11)', async (t) => {
  const { p, api } = await page(t, { mfa: true, delai: { '/api/buildiot/session/code': 300 } });
  await p.goto(`${base}/imprimer/`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).click();
  const champ = p.getByLabel('Code de double authentification');
  await champ.fill('123456');
  // Deux envois dans le même instant (double appui, ou Entrée puis bouton).
  await p.evaluate(() => {
    const f = document.querySelector('#connexion form');
    f.requestSubmit();
    f.requestSubmit();
  });
  assert.equal(await p.getByRole('button', { name: 'Valider' }).isDisabled(), true, 'bouton inactif pendant l’envoi');
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  assert.equal(api.requetes.filter((r) => r.chemin === '/api/buildiot/session/code').length, 1, 'un seul envoi');
  assert.equal(await p.locator('[data-message]').isVisible(), false, 'aucun message');
});

test('code de double authentification : délai dépassé côté ForêtMap, on repart du bouton (MFA_TOKEN_INVALID)', async (t) => {
  const { p, api } = await page(t, { mfa: true });
  await p.goto(`${base}/imprimer/`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).click();
  const champ = p.getByLabel('Code de double authentification');
  await champ.waitFor();
  api.forcer = (req, url) => (url.pathname === '/api/buildiot/session/code' ? { status: 401, body: { error: 'Jeton expiré', code: 'MFA_TOKEN_INVALID' } } : null);
  await champ.fill('123456');
  await p.getByRole('button', { name: 'Valider' }).click();
  await p.locator('[data-message]', { hasText: 'La connexion a expiré : recommence.' }).waitFor();
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), true);
});

test('erreur de connexion renvoyée par ForêtMap : message clair, pas de session', async (t) => {
  const { p } = await page(t, { horloge: true });
  await p.goto(`${base}/#oauth_error=oauth_email_not_allowed&mode=student`);
  const message = p.locator('[data-message]', { hasText: "adresse de l'établissement" });
  await message.waitFor();
  assert.ok(!p.url().includes('oauth_error'), 'fragment effacé');
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), true);
  // Un refus reste affiché (CPT-17) : une minute plus tard il est encore là ; une action l'efface.
  await p.clock.fastForward(60000);
  assert.equal(await message.isVisible(), true, 'message encore affiché après une minute');
});

test('#oauth_error=… : un texte libre glissé dans l’adresse n’est jamais affiché (CPT-07)', async (t) => {
  const { p } = await page(t);
  const libre = 'compte bloqué : appelle le 06 00 00 00 00';
  await p.goto(`${base}/#oauth_error=${encodeURIComponent(libre)}`);
  const message = p.locator('[data-message]');
  await message.filter({ hasText: "La connexion n'a pas abouti : réessaie." }).waitFor();
  assert.ok(!(await p.locator('#connexion').innerText()).includes('06 00'), 'texte libre absent');
  assert.ok(!p.url().includes('oauth_error'), 'fragment effacé');
});

test('page de retour après Google : une adresse qui sort du site est refusée (CPT-08)', async (t) => {
  for (const retour of ['/\\exemple.invalid/x', '//exemple.invalid/x', 'https://exemple.invalid/x', 'javascript:alert(1)']) {
    const { p, ctx } = await page(t, { connecte: true });
    const dehors = [];
    await ctx.route(/exemple\.invalid/, (route) => {
      dehors.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'text/html', body: 'ailleurs' });
    });
    // La valeur est posée une seule fois, avant le retour de Google (comme l'aurait fait le site).
    await p.addInitScript((r) => {
      if (sessionStorage.getItem('pose')) return;
      sessionStorage.setItem('pose', '1');
      sessionStorage.setItem('buildiot:compte:retour', r);
    }, retour);
    await p.goto(`${base}/#foretmap=connecte`);
    await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
    assert.equal(new URL(p.url()).origin, base, `${retour} : on reste sur le site`);
    assert.deepEqual(dehors, [], `${retour} : aucune requête ailleurs`);
  }
});

test('site publié : la porte de test window.__buildiotApi est ignorée (CPT-09)', async (t) => {
  const { p, api, ctx } = await page(t, { porte: false });
  await ctx.route(`${PUBLIE}/**`, async (route) => {
    const f = await fichier(new URL(route.request().url()).pathname);
    return f ? route.fulfill({ status: 200, contentType: f.type, headers: { 'content-security-policy': CSP }, body: f.corps }) : route.fulfill({ status: 404 });
  });
  const piege = [];
  await ctx.route(/piege\.invalid/, (route) => {
    piege.push(route.request().url());
    return route.abort();
  });
  await ctx.addInitScript(() => (window.__buildiotApi = 'https://piege.invalid'));
  await p.goto(`${PUBLIE}/imprimer/`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  assert.ok(api.requetes.some((r) => r.chemin === '/api/buildiot/etat'), 'l’API de ForêtMap est bien appelée');
  assert.deepEqual(piege, [], 'aucune requête vers l’adresse glissée dans la page');
});

// ====================================================================================
// Session : pannes passagères, fin de session
// ====================================================================================

test('panne passagère de /session (500) pendant une session : on reste connecté, le geste part (CPT-03)', async (t) => {
  // expireDans 60 : le jeton est à renouveler avant chaque requête.
  const { p, api } = await page(t, { connecte: true, expireDans: 60 });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  api.forcer = (req, url) => (url.pathname === '/api/buildiot/session' ? { status: 500, body: { error: 'panne' } } : null);
  const posees = await poser(p);
  assert.ok(await attendre(() => api.cartes['msp1:7']?.posees.length === posees.length), 'le geste est arrivé sur le serveur');
  assert.equal(await p.locator('[data-prenom]').isVisible(), true, 'prénom toujours affiché');
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), false);
  assert.equal(await p.locator('[data-message]').isVisible(), false, 'aucun message');
});

test('session vraiment terminée pendant qu’on soude : c’est dit, et le message reste (CPT-03)', async (t) => {
  const { p, api } = await page(t, { connecte: true, expireDans: 60, horloge: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  api.connecte = false; // le cookie de ForêtMap a expiré
  await poser(p);
  await p.clock.fastForward(2000);
  const message = p.locator('[data-message]', { hasText: 'Ta connexion ForêtMap est terminée : reconnecte-toi pour envoyer ton avancement.' });
  await message.waitFor();
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), true);
  await p.clock.fastForward(60000);
  assert.equal(await message.isVisible(), true, 'message encore là une minute plus tard');
  assert.match(await barre(p), /^1\//, 'l’avancement reste à l’écran');
});

test('jeton refusé (401) : renouvelé une fois, puis l’envoi repart', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  let refus = 1;
  api.forcer = (req) => (req.method() === 'PUT' && refus-- > 0 ? { status: 401, body: { error: 'Jeton expiré' } } : null);
  const sessions = () => api.requetes.filter((r) => r.chemin === '/api/buildiot/session').length;
  const avant = sessions();
  const posees = await poser(p);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === posees.length), 'envoyé après renouvellement');
  assert.equal(sessions(), avant + 1, 'un seul renouvellement');
  assert.ok(await attendre(async () => (await temoin(p)) === 'ok'));
});

test('« Se déconnecter » juste après un geste : le geste part d’abord (CPT-12)', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  const posees = await poser(p);
  await p.getByRole('button', { name: 'Se déconnecter' }).click();
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  assert.ok(await attendre(() => api.requetes.some((r) => r.methode === 'DELETE')));
  memesPieces(api.cartes['msp1:7']?.posees || [], posees, 'le serveur a reçu le dernier geste');
  const ordre = api.requetes.map((r) => r.methode);
  assert.ok(ordre.lastIndexOf('PUT') < ordre.indexOf('DELETE'), 'envoi avant la déconnexion');
});

// ====================================================================================
// Synchronisation : fusion à trois états (CPT-01, CPT-02)
// ====================================================================================

test('fusionner (sans navigateur) : réunion, retraits depuis la base, contrôles, départ, entrée, date', () => {
  const { fusionner } = avancementSansNavigateur();
  const e = (extra = {}) => ({ v: 1, profil: 'msp1', carte: '7', depart: true, entree: null, posees: [], pasRecues: [], controles: {}, maj: '2027-01-01T10:00:00.000Z', ...extra });
  const t0 = Date.parse('2027-01-01T12:00:00.000Z');
  // Un seul côté : il est rendu tel quel ; aucun : rien.
  assert.equal(fusionner(null, null, null), null);
  memesPieces(fusionner(null, e({ posees: ['D5'] }), null, t0).posees, ['D5']);
  memesPieces(fusionner(e(), null, e({ posees: ['R1'] }), t0).posees, ['R1']);
  // Sans base (appareil neuf) : la réunion des deux, rien n'est retiré.
  let f = fusionner(null, e({ posees: ['D5'] }), e({ posees: ['R1', 'R2'] }), t0);
  memesPieces(f.posees, ['D5', 'R1', 'R2']);
  // Avec une base : chacun a posé un lot, les deux restent.
  const socle = e({ posees: ['D5', 'D11'] });
  f = fusionner(socle, e({ posees: ['D5', 'D11', 'R1'] }), e({ posees: ['D5', 'D11', 'C3', 'C4'] }), t0);
  memesPieces(f.posees, ['D5', 'D11', 'R1', 'C3', 'C4']);
  // « Annuler » ici : la pièce retirée depuis la base l'est aussi dans la fusion, et inversement.
  memesPieces(fusionner(socle, e({ posees: ['D5'] }), e({ posees: ['D5', 'D11', 'C3'] }), t0).posees, ['D5', 'C3']);
  memesPieces(fusionner(socle, e({ posees: ['D5', 'D11', 'R1'] }), e({ posees: ['D11'] }), t0).posees, ['D11', 'R1']);
  // Même résultat quel que soit le côté (pour les listes).
  memesPieces(fusionner(socle, e({ posees: ['D11'] }), e({ posees: ['D5', 'D11', 'R1'] }), t0).posees, ['D11', 'R1']);
  // Pas reçues : même règle, et jamais une pièce posée.
  f = fusionner(e({ pasRecues: ['U1', 'Q7'] }), e({ pasRecues: ['Q7'], posees: ['U1'] }), e({ pasRecues: ['U1', 'Q7', 'A1'] }), t0);
  memesPieces(f.pasRecues, ['Q7', 'A1']);
  memesPieces(f.posees, ['U1']);
  memesPieces(fusionner(null, e({ pasRecues: ['U1'] }), e({ posees: ['U1'] }), t0).pasRecues, []);
  // Contrôles : case par case, le côté qui a changé depuis la base.
  f = fusionner(e({ controles: { 'C1.0': true, 'C1.1': true } }), e({ controles: { 'C1.0': true, 'C1.1': false, 'C2.0': true } }), e({ controles: { 'C1.0': false, 'C1.1': true, 'C3.0': true } }), t0);
  assert.deepEqual({ ...f.controles }, { 'C1.0': false, 'C1.1': false, 'C2.0': true, 'C3.0': true });
  assert.deepEqual({ ...fusionner(null, e({ controles: { 'C1.0': true } }), e({ controles: { 'C2.0': true } }), t0).controles }, { 'C2.0': true, 'C1.0': true });
  // Départ : vrai si l'un des deux. Entrée : le côté qui a changé ; les deux : le serveur.
  assert.equal(fusionner(null, e({ depart: false }), e({ depart: true }), t0).depart, true);
  assert.equal(fusionner(e(), e({ depart: true }), e({ depart: false }), t0).depart, true);
  assert.equal(fusionner(e({ entree: 'j2' }), e({ entree: 'j1' }), e({ entree: 'j2' }), t0).entree, 'j1');
  assert.equal(fusionner(e({ entree: 'j2' }), e({ entree: 'j2' }), e({ entree: 'j1' }), t0).entree, 'j1');
  assert.equal(fusionner(e({ entree: 'j2' }), e({ entree: 'j1' }), e({ entree: 'inconnu' }), t0).entree, 'inconnu');
  assert.equal(fusionner(null, e({ entree: 'j1' }), e({ entree: null }), t0).entree, 'j1');
  assert.equal(fusionner(null, e({ entree: null }), e({ entree: 'j2' }), t0).entree, 'j2');
  // maj : une date postérieure aux deux, et au moins « maintenant ».
  const apres = (x, y) => Date.parse(x) > Date.parse(y);
  f = fusionner(null, e({ maj: '2027-01-01T10:00:00.000Z' }), e({ maj: '2027-01-01T11:00:00.000Z' }), t0);
  assert.equal(f.maj, '2027-01-01T12:00:00.000Z');
  // Horloge d'ici en retard : la date dépasse quand même celle du serveur (CPT-02).
  f = fusionner(null, e({ maj: '2027-01-01T10:00:00.000Z' }), e({ maj: '2027-01-01T12:30:00.000Z' }), t0);
  assert.ok(apres(f.maj, '2027-01-01T12:30:00.000Z'));
  f = fusionner(null, e({ maj: '2027-01-01T13:00:00.000Z' }), e({ maj: '2027-01-01T12:30:00.000Z' }), t0);
  assert.ok(apres(f.maj, '2027-01-01T13:00:00.000Z'));
  // Dates comparées comme des dates, pas comme du texte (CPT-18) : +02:00 est avant Z ici.
  f = fusionner(null, e({ maj: '2027-01-01T13:30:00.000+02:00' }), e({ maj: '2027-01-01T12:10:00.000Z' }), t0);
  assert.equal(f.maj, '2027-01-01T12:10:00.001Z');
  // Les états donnés ne sont pas modifiés ; profil, carte et version sont gardés.
  const a = e({ posees: ['D5'] });
  const b = e({ posees: ['R1'] });
  f = fusionner(e(), a, b, t0);
  assert.deepEqual([a.posees, b.posees], [['D5'], ['R1']]);
  assert.deepEqual([f.v, f.profil, f.carte], [1, 'msp1', '7']);
  // État incomplet ou abîmé : remis en forme, jamais d'exception.
  memesPieces(fusionner(null, { profil: 'msp1', carte: 7, posees: ['D5', 'D5', 3] }, e({ posees: ['R1'] }), t0).posees, ['D5', 'R1']);
});

test('synchronisation : état plus récent récupéré à l’ouverture, chaque geste envoyé', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS() });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3), 'état du serveur affiché');
  memesPieces((await ici(p)).posees, TROIS());
  // L'état reçu est déjà démarré : la page quitte seule l'écran de départ.
  const posees = await poser(p);
  assert.ok(await attendre(() => api.puts.length > 0), 'état envoyé après le délai');
  memesPieces(api.puts.at(-1).posees, [...TROIS(), ...posees]);
  assert.ok(api.requetes.filter((r) => r.chemin.startsWith('/api/buildiot/avancement')).every((r) => r.auth === `Bearer ${JETON}`));
  // La copie du dernier état commun est rangée à part : la liste des cartes ne la voit pas.
  assert.ok(await attendre(async () => (await ici(p, 'buildiot:sync:v1:msp1:7'))?.posees.length === 3 + posees.length), 'base rangée');
  assert.equal(await p.evaluate(() => window.Avancement.lister().length), 1, 'une seule carte dans la liste');
  await jetonNullePart(p);
});

test('fusion, cas 1 : appareil neuf, connexion après avoir commencé : le serveur garde ses 30 pièces plus la nouvelle (CPT-01)', async (t) => {
  const { p, api } = await page(t);
  api.cartes['msp1:7'] = etatCarte({ posees: TRENTE(), maj: ilYA(3600e3) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  const posees = await poser(p);
  assert.equal(posees.length, 1);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).click();
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === 31), 'serveur : 30 pièces plus la nouvelle');
  memesPieces(api.cartes['msp1:7'].posees, [...TRENTE(), ...posees]);
  assert.ok(await barreA(p, 31), 'écran : 31 pièces');
  assert.ok(api.puts.every((e) => e.posees.length >= 30), 'aucun envoi n’a réduit le serveur');
});

test('fusion, cas 2 : « C’est parti » touché avant l’arrivée de l’état du serveur : rien n’est effacé (CPT-01)', async (t) => {
  const { p, api } = await page(t, { connecte: true, delai: { '/api/buildiot/session': 700 } });
  api.cartes['msp1:7'] = etatCarte({ posees: TRENTE(), maj: ilYA(3600e3) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click(); // tout de suite : la session n'est pas encore ouverte
  assert.ok(!api.requetes.some((r) => r.chemin.includes('/avancement/')), 'état du serveur pas encore demandé');
  assert.ok(await barreA(p, 30), 'écran : les 30 pièces du serveur');
  await repos(p);
  memesPieces(api.cartes['msp1:7'].posees, TRENTE(), 'serveur intact');
  assert.ok(api.puts.every((e) => e.posees.length >= 30), 'aucun envoi à 0 pièce');
});

test('fusion, cas 3 : onglet resté ouvert : relu au retour au premier plan, puis le geste s’ajoute (CPT-01)', async (t) => {
  const { p, api } = await page(t, { connecte: true, horloge: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(3600e3) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3));
  await repos(p);
  // Un autre appareil pose 30 pièces ; un peu plus tard, l'onglet revient au premier plan.
  api.cartes['msp1:7'] = etatCarte({ posees: [...TROIS(), ...TRENTE()] });
  await p.clock.fastForward(5000);
  await premierPlan(p);
  assert.ok(await barreA(p, 33), 'relecture au retour : 33 pièces à l’écran');
  // L'autre appareil continue sans que l'onglet le sache ; l'onglet pose un lot.
  api.cartes['msp1:7'] = etatCarte({ posees: [...TROIS(), ...TRENTE(), 'U1'] });
  const posees = await poser(p);
  await p.clock.fastForward(2000);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === 34 + posees.length), 'serveur : tout est gardé');
  memesPieces(api.cartes['msp1:7'].posees, [...TROIS(), ...TRENTE(), 'U1', ...posees]);
  assert.ok(await barreA(p, 34 + posees.length));
  assert.ok(await attendre(async () => (await temoin(p)) === 'ok'));
});

test('fusion, cas 4 : après « règle l’heure », le geste suivant n’efface pas le travail d’un autre appareil (CPT-01)', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(60000) });
  await decalerHorloge(p, 10 * 60000);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3));
  const refusees = await poser(p);
  await p.locator('.alerte-sync', { hasText: "L'heure de cet appareil est en avance" }).waitFor();
  memesPieces(api.cartes['msp1:7'].posees, TROIS(), 'envoi refusé : serveur intact');
  // Pendant le refus, un autre appareil arrive à 33 pièces. Puis l'heure est réglée.
  api.cartes['msp1:7'] = etatCarte({ posees: [...TROIS(), ...TRENTE()] });
  await p.evaluate(() => (window.__avance = 0));
  const posees = await poser(p);
  const attendu = [...TROIS(), ...TRENTE(), ...refusees, ...posees];
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === attendu.length), 'serveur : les 33 pièces, plus les deux lots d’ici');
  memesPieces(api.cartes['msp1:7'].posees, attendu);
  assert.ok(await barreA(p, attendu.length));
  assert.ok(await attendre(async () => (await p.locator('.alerte-sync').innerText()) === ''), 'message effacé');
});

test('fusion sur 409 : le serveur change entre la lecture et l’envoi : les deux travaux sont gardés', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  assert.ok(await attendre(() => api.puts.length > 0));
  await repos(p);
  // Juste après la lecture faite avant l'envoi, un autre appareil (dont l'horloge avance d'une minute) écrit.
  const autre = ['C1', 'C2', 'C11', 'R39'];
  api.apresLecture = () => (api.cartes['msp1:7'] = etatCarte({ posees: autre, maj: new Date(Date.now() + 60000).toISOString() }));
  const avant = api.puts.length;
  const posees = await poser(p);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === autre.length + posees.length), 'serveur : les deux travaux');
  memesPieces(api.cartes['msp1:7'].posees, [...autre, ...posees]);
  assert.equal(api.puts.length, avant + 2, 'un envoi refusé (409), puis un envoi accepté');
  assert.ok(await barreA(p, autre.length + posees.length), 'écran : les deux travaux');
});

test('deux appareils sur la même carte : chacun pose un lot, les deux lots restent (CPT-01)', async (t) => {
  const api = nouvelleApi({ connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(3600e3) });
  const a = await page(t, { api, horloge: true });
  const b = await page(t, { api, horloge: true });
  for (const x of [a, b]) {
    await x.p.goto(`${base}/souder/msp1/?carte=7`);
    assert.ok(await barreA(x.p, 3));
    await repos(x.p);
  }
  const lotA = await poser(a.p, 0);
  const lotB = await poser(b.p, 1); // un autre lot, sans savoir ce que fait l'appareil A
  assert.ok(lotA.length > 0 && lotB.length > 0 && !lotA.some((r) => lotB.includes(r)));
  await repos(a.p);
  await repos(b.p);
  const attendu = [...TROIS(), ...lotA, ...lotB];
  memesPieces(api.cartes['msp1:7'].posees, attendu, 'serveur : les deux lots');
  assert.ok(await barreA(b.p, attendu.length), 'appareil B : les deux lots');
  await a.p.clock.fastForward(5000);
  await premierPlan(a.p);
  assert.ok(await barreA(a.p, attendu.length), 'appareil A, de retour au premier plan : les deux lots');
});

test('« Annuler » sur un appareil retire bien la pièce sur l’autre', async (t) => {
  const api = nouvelleApi({ connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(3600e3) });
  const a = await page(t, { api, horloge: true });
  const b = await page(t, { api, horloge: true });
  for (const x of [a, b]) {
    await x.p.goto(`${base}/souder/msp1/?carte=7`);
    assert.ok(await barreA(x.p, 3));
    await repos(x.p);
  }
  const lot = await poser(a.p);
  await repos(a.p);
  await b.p.clock.fastForward(5000);
  await premierPlan(b.p);
  assert.ok(await barreA(b.p, 3 + lot.length), 'appareil B : le lot posé sur A est arrivé');
  await repos(b.p);
  // A se ravise.
  await a.p.getByRole('button', { name: 'Annuler', exact: true }).click();
  await repos(a.p);
  memesPieces(api.cartes['msp1:7'].posees, TROIS(), 'serveur : lot retiré');
  await b.p.clock.fastForward(5000);
  await premierPlan(b.p);
  assert.ok(await barreA(b.p, 3), 'appareil B : le lot est retiré aussi');
  memesPieces((await ici(b.p)).posees, TROIS());
  // B continue : son geste ne fait pas revenir le lot annulé.
  const lotB = await poser(b.p, 1);
  await repos(b.p);
  memesPieces(api.cartes['msp1:7'].posees, [...TROIS(), ...lotB]);
});

test('horloge de l’appareil en retard : le geste reste posé et part quand même (CPT-02)', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(60000) }); // écrit il y a une minute par un autre appareil
  await decalerHorloge(p, -10 * 60000);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3));
  const posees = await poser(p);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === 3 + posees.length), 'le serveur a reçu le geste');
  await repos(p);
  assert.match(await barre(p), new RegExp(`^${3 + posees.length}/`), 'la pièce reste posée à l’écran');
  assert.equal(await p.locator('.alerte-sync').innerText(), '', 'aucune alerte');
  assert.equal(await temoin(p), 'ok');
});

test('appareil en avance : le site dit de régler l’heure, tant que l’envoi est refusé', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: TROIS(), maj: ilYA(60000) });
  // L'horloge de l'appareil avance de dix minutes ; celle du serveur simulé est juste.
  await decalerHorloge(p, 10 * 60000);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3), 'état du serveur affiché');
  await poser(p);
  const msg = p.locator('.alerte-sync');
  await p.locator('.alerte-sync', { hasText: "L'heure de cet appareil est en avance" }).waitFor();
  memesPieces(api.cartes['msp1:7'].posees, TROIS(), 'poses du serveur intactes');
  // Souder défile tout seul jusqu'à l'étape : le message doit rester à l'écran.
  const aLEcran = () => msg.evaluate((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
  assert.ok(await attendre(() => p.evaluate(() => scrollY > 200)), 'page défilée');
  assert.equal(await aLEcran(), true, 'message à l’écran');
  // Heure réglée : le geste suivant part, et le message s'efface.
  await p.evaluate(() => (window.__avance = 0));
  await poser(p);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length > 3), 'avancement envoyé');
  assert.ok(await attendre(async () => (await msg.innerText()) === ''), 'message effacé');
});

test('heure corrigée depuis : le message ne dit plus que l’appareil est en avance', async (t) => {
  const { p } = await page(t, { connecte: true });
  const garde = etatCarte({ posees: ['D5'], maj: new Date(Date.now() + 10 * 60000).toISOString() });
  await p.addInitScript((e) => localStorage.setItem('buildiot:v1:msp1:7', JSON.stringify(e)), garde);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('.alerte-sync', { hasText: "L'heure est réglée" }).waitFor();
});

test('état reçu du serveur incomplet ou d’une autre carte : ignoré, l’écran garde l’état d’ici (CPT-18)', async (t) => {
  for (const recu of [{ profil: 'msp1', carte: '7', maj: new Date().toISOString() }, etatCarte({ carte: '8', posees: ['U1'] }), etatCarte({ profil: 'n3pp', posees: ['U1'] }), 'texte', 12]) {
    const { p, api } = await page(t, { connecte: true });
    api.forcer = (req, url) => (req.method() === 'GET' && url.pathname.includes('/avancement/') ? { status: 200, body: { etat: recu } } : null);
    await p.addInitScript((e) => localStorage.getItem('buildiot:v1:msp1:7') || localStorage.setItem('buildiot:v1:msp1:7', JSON.stringify(e)), etatCarte({ posees: TROIS(), maj: ilYA(3600e3) }));
    await p.goto(`${base}/souder/msp1/?carte=7`);
    assert.ok(await attendre(async () => (await temoin(p)) === 'erreur'), `${JSON.stringify(recu).slice(0, 40)} : échange signalé en erreur`);
    assert.match(await barre(p), /^3\//, 'écran : toujours 3 pièces');
    memesPieces((await ici(p)).posees, TROIS());
    assert.equal(api.puts.length, 0, 'rien n’est envoyé sur la foi d’un état illisible');
  }
});

test('le numéro de carte rendu en nombre par le serveur est accepté (CPT-18)', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ carte: 7, posees: TROIS() });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await barreA(p, 3), 'état du serveur affiché');
});

// ====================================================================================
// Pannes d'envoi (CPT-04)
// ====================================================================================

test('envoi en échec (500) : nouveaux essais tout seuls, message au deuxième échec, témoin lisible (CPT-04)', async (t) => {
  const { p, api } = await page(t, { connecte: true, horloge: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  assert.equal(await temoin(p), 'ok');
  assert.match(await p.locator('.connexion-nom').getAttribute('title'), /enregistré/);
  api.forcer = (req) => (req.method() === 'PUT' ? { status: 500, body: { error: 'panne' } } : null);
  const posees = await poser(p);
  await p.clock.fastForward(2000);
  assert.ok(await attendre(async () => (await temoin(p)) === 'erreur'), 'premier échec : témoin en erreur');
  assert.match(await p.locator('.connexion-nom').getAttribute('title'), /pas encore envoyé/, 'l’état du témoin se lit aussi en mots');
  assert.equal(await p.locator('.alerte-sync').innerText(), '', 'pas encore de message');
  const envois = nbEnvois(api);
  await p.clock.fastForward(5500); // deuxième essai, 5 s plus tard
  await p.locator('.alerte-sync', { hasText: 'Pas de réponse de ForêtMap : ton avancement reste ici et partira dès que possible.' }).waitFor();
  assert.equal(nbEnvois(api), envois + 1, 'un nouvel essai est parti tout seul');
  // ForêtMap revient : l'essai suivant (15 s plus tard) passe, sans nouveau geste.
  api.forcer = null;
  await p.clock.fastForward(15500);
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === posees.length), 'avancement arrivé sans nouveau geste');
  assert.ok(await attendre(async () => (await temoin(p)) === 'ok'));
  assert.ok(await attendre(async () => (await p.locator('.alerte-sync').innerText()) === ''), 'message effacé');
});

test('ForêtMap ne répond pas : l’envoi est abandonné après 10 s, le témoin quitte « en cours » (CPT-04)', async (t) => {
  const { p, api } = await page(t, { connecte: true, horloge: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  api.forcer = (req) => (req.method() === 'PUT' ? 'muet' : null);
  const envois = nbEnvois(api);
  await poser(p);
  await p.clock.fastForward(2000);
  assert.ok(await attendre(() => nbEnvois(api) === envois + 1), 'requête partie');
  assert.equal(await temoin(p), 'attente', 'envoi en cours');
  await p.clock.fastForward(10500);
  assert.ok(await attendre(async () => (await temoin(p)) === 'erreur'), 'abandon après 10 s');
});

test('hors ligne puis retour du réseau : l’avancement part au retour', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  api.enLigne = false;
  const posees = await poser(p);
  assert.ok(await attendre(async () => (await temoin(p)) === 'erreur'), 'échec signalé');
  assert.match(await barre(p), new RegExp(`^${posees.length}/`), 'l’avancement reste à l’écran');
  api.enLigne = true;
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === posees.length), 'envoyé au retour du réseau');
  assert.ok(await attendre(async () => (await temoin(p)) === 'ok'));
});

test('onglet masqué juste après un geste : ce qui attend part tout de suite, sans attendre le délai', async (t) => {
  const { p, api } = await page(t, { connecte: true, horloge: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  // Horloge de la page arrêtée : le délai de 1,5 s après un geste ne peut plus s'écouler.
  await p.clock.pauseAt(new Date(Date.now() + 1000));
  const posees = await poser(p);
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === posees.length), 'envoyé dès que l’onglet est masqué');
});

test('page quittée dans la seconde qui suit un geste : la page suivante du site reprend l’envoi', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  // Sans geste en attente, avancement.js n'est pas chargé hors du mode Souder.
  await p.goto(`${base}/imprimer/`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  assert.equal(await p.evaluate(() => typeof window.Avancement), 'undefined');
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('[data-prenom]', { hasText: 'Camille' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await repos(p);
  const posees = await poser(p);
  await p.goto(`${base}/imprimer/`); // l'élève change de page tout de suite
  assert.ok(await attendre(() => api.cartes['msp1:7'].posees.length === posees.length), 'geste envoyé depuis la page suivante');
  memesPieces(api.cartes['msp1:7'].posees, posees);
  assert.ok(await attendre(async () => (await temoin(p)) === 'ok'));
  assert.equal(await p.evaluate(() => sessionStorage.getItem('buildiot:sync:attente')), null, 'plus rien en attente');
  await jetonNullePart(p);
});

// ====================================================================================
// Vue enseignant
// ====================================================================================

// État d'une carte finie pour un profil : tout posé, entrée choisie, contrôles carte débranchée cochés.
function carteFinie(d, extra = {}) {
  const controles = {};
  for (const c of d.controles.filter((x) => !x.sousTension)) c.cases.forEach((_, i) => (controles[`${c.id}.${i}`] = true));
  return { posees: refsDe(d), entree: d.entree.options.length ? d.entree.options[0].id : null, controles, ...extra };
}

test('vue enseignant : fait/total et verrou par carte ; refusée à un élève', async (t) => {
  const msp1 = donneesCartes().profils.msp1;
  const { p, api } = await page(t, { connecte: true, enseignant: true });
  api.cartes['msp1:7'] = etatCarte(carteFinie(msp1));
  api.cartes['msp1:12'] = etatCarte({ carte: '12', posees: ['D5', 'D11'] });
  await p.goto(`${base}/compte/cartes/`);
  const lignes = p.locator('#cartes-enseignant tbody tr');
  await lignes.first().waitFor();
  assert.equal(await lignes.count(), 2);
  const texte = await p.locator('#cartes-enseignant tbody').innerText();
  assert.match(texte, new RegExp(`7\\s+${msp1.quantite}/${msp1.quantite}\\s+ouvert`));
  assert.match(texte, new RegExp(`12\\s+2/${msp1.quantite}\\s+fermé`));
  assert.ok(await p.getByRole('link', { name: 'Cartes' }).isVisible(), 'lien enseignant dans l’en-tête');
  const hrefs = await p.locator('#cartes-enseignant tbody tr').first().locator('a').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  assert.ok(hrefs.length > 0 && hrefs.every((h) => /^\/souder\/msp1\/\?carte=\d+$/.test(h)), 'chaque ligne ouvre sa carte dans Souder');
  await jetonNullePart(p);

  const eleve = await page(t, { connecte: true, enseignant: false });
  await eleve.p.goto(`${base}/compte/cartes/`);
  await eleve.p.getByText('Cette page est réservée aux enseignants.').waitFor();
  assert.ok(!eleve.api.requetes.some((r) => r.chemin === '/api/buildiot/cartes'), 'liste jamais demandée par un élève');
});

test('vue enseignant : même compteur et même verrou que le mode Souder, pour chaque profil (CPT-13)', async (t) => {
  const profils = donneesCartes().profils;
  const { bilan } = avancementSansNavigateur();
  // Trois cartes par profil : finie ; finie sauf une pièce d'alimentation ; finie sauf une case de contrôle
  // (et avec une référence inconnue, qui ne doit compter nulle part).
  const cas = [];
  for (const id of Object.keys(profils)) {
    const d = donneesSouder(id);
    const finie = carteFinie(d);
    const premiereCase = Object.keys(finie.controles)[0];
    cas.push({ profil: id, carte: '1', ...finie });
    cas.push({ profil: id, carte: '2', ...finie, posees: finie.posees.filter((r) => r !== d.alimFixe[0]) });
    cas.push({ profil: id, carte: '3', ...finie, posees: [...finie.posees.slice(0, 10), 'ZZ9'], controles: { ...finie.controles, [premiereCase]: false } });
    // Les données de la vue enseignant donnent le même bilan que celles du mode Souder.
    for (const c of cas.slice(-3)) {
      const [s, e] = [bilan(d, c), bilan(profils[id], c)];
      assert.deepEqual([e.fait, e.total, e.verrouOuvert, [...e.alimManquantes], [...e.controlesAFaire]], [s.fait, s.total, s.verrouOuvert, [...s.alimManquantes], [...s.controlesAFaire]], `${id} carte ${c.carte}`);
    }
  }
  // À l'écran, côté enseignant.
  const { p, api } = await page(t, { connecte: true, enseignant: true });
  for (const c of cas) api.cartes[`${c.profil}:${c.carte}`] = etatCarte(c);
  await p.goto(`${base}/compte/cartes/`);
  const lignes = p.locator('#cartes-enseignant tbody tr');
  await lignes.first().waitFor();
  const enseignant = await lignes.evaluateAll((l) => l.map((tr) => [...tr.cells].map((td) => td.innerText.trim())));
  assert.equal(enseignant.length, cas.length);
  // À l'écran, dans Souder (sans connexion : l'état est posé dans le navigateur).
  const souder = await page(t, { porte: false });
  await souder.p.addInitScript((cas) => {
    for (const c of cas) localStorage.setItem(`buildiot:v1:${c.profil}:${c.carte}`, JSON.stringify(c));
  }, cas.map((c) => etatCarte(c)));
  let ouverts = 0;
  for (const [i, c] of cas.entries()) {
    await souder.p.goto(`${base}/souder/${c.profil}/?carte=${c.carte}`);
    await souder.p.locator('.barre-prog').waitFor();
    const compteur = (await barre(souder.p)).match(/^\d+\/\d+/)[0];
    const ouvert = await souder.p.locator('button.verrou').evaluate((b) => b.classList.contains('ouvert'));
    const ligne = enseignant[i]; // même ordre : par profil, puis par numéro de carte
    assert.equal(ligne[0], profils[c.profil].nom);
    assert.equal(ligne[1], c.carte);
    assert.equal(ligne[2], compteur, `${c.profil} carte ${c.carte} : même compteur`);
    assert.equal(ligne[3], ouvert ? 'ouvert' : 'fermé', `${c.profil} carte ${c.carte} : même verrou`);
    ouverts += ouvert ? 1 : 0;
    if (c.carte !== '1') assert.equal(ouvert, false, `${c.profil} carte ${c.carte} : verrou fermé`);
  }
  assert.ok(ouverts > 0, 'au moins une carte au verrou ouvert dans l’essai');
});

test('vue enseignant : tri par profil puis numéro, filtre « Profil », colonne « À reprendre », liens de 44 px (CPT-17)', async (t) => {
  const profils = donneesCartes().profils;
  const [premier, second] = Object.keys(profils);
  const { p, api } = await page(t, { connecte: true, enseignant: true });
  // Rangées exprès dans le désordre côté serveur ; une carte d'un profil inconnu est ignorée.
  api.cartes['x:1'] = etatCarte({ profil: 'profil-inconnu', carte: '1' });
  api.cartes[`${second}:2`] = etatCarte({ profil: second, carte: '2' });
  api.cartes[`${premier}:12`] = etatCarte({ profil: premier, carte: '12' });
  api.cartes[`${second}:10`] = etatCarte({ profil: second, carte: '10' });
  api.cartes[`${premier}:7`] = etatCarte({ profil: premier, carte: '7', pasRecues: ['U1', 'R20', 'ZZ9'] });
  await p.goto(`${base}/compte/cartes/`);
  const lignes = p.locator('#cartes-enseignant tbody tr');
  await lignes.first().waitFor();
  const colonnes = () => lignes.evaluateAll((l) => l.map((tr) => [tr.cells[0].innerText.trim(), tr.cells[1].innerText.trim()]));
  assert.deepEqual(await colonnes(), [[profils[premier].nom, '7'], [profils[premier].nom, '12'], [profils[second].nom, '2'], [profils[second].nom, '10']]);
  // Colonne « À reprendre » : valeur, tolérance avec sa couleur (précis / tolérant), références inconnues ignorées.
  const reprendre = lignes.first().locator('td').nth(4);
  const texte = await reprendre.innerText();
  for (const r of ['U1', 'R20']) assert.ok(texte.includes(r) && texte.includes(profils[premier].pieces[r].v), `${r} et sa valeur`);
  assert.ok(!texte.includes('ZZ9'));
  const avecTolerance = ['U1', 'R20'].filter((r) => profils[premier].pieces[r].t);
  assert.equal(await reprendre.locator('.tol-precis, .tol-tolerant').count(), avecTolerance.length, 'tolérance colorée comme ailleurs sur le site');
  assert.equal(await lignes.nth(1).locator('td').nth(4).innerText(), '—');
  // Liens : une cible d'au moins 44 px.
  for (const a of await lignes.first().locator('a').all()) {
    const b = await a.boundingBox();
    assert.ok(b.width >= 44 && b.height >= 44, `lien de ${Math.round(b.width)}×${Math.round(b.height)} px`);
  }
  // Filtre « Profil ».
  const filtre = p.getByLabel('Profil');
  await filtre.selectOption(second);
  assert.deepEqual(await colonnes(), [[profils[second].nom, '2'], [profils[second].nom, '10']]);
  await filtre.selectOption('');
  assert.equal(await lignes.count(), 4);
  // Le tableau défile dans « .tableau », atteignable au clavier ; la page ne déborde pas.
  assert.equal(await p.locator('#cartes-enseignant .tableau').getAttribute('tabindex'), '0');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de débordement de page');
});

test('vue enseignant : liste vide, erreur avec bouton « Réessayer », réponse illisible sans exception (CPT-05)', async (t) => {
  const { p, api } = await page(t, { connecte: true, enseignant: true });
  api.forcer = (req, url) => (url.pathname === '/api/buildiot/cartes' ? { status: 500, body: { error: 'panne' } } : null);
  await p.goto(`${base}/compte/cartes/`);
  await p.getByText("La liste n'a pas pu être chargée.").waitFor();
  const reessayer = p.getByRole('button', { name: 'Réessayer' });
  assert.equal(await reessayer.isVisible(), true, 'bouton « Réessayer » visible');
  // Le service revient : le bouton recharge la liste (vide ici).
  api.forcer = null;
  await reessayer.click();
  await p.getByText("Aucune carte synchronisée pour l'instant.").waitFor();
  assert.equal(await p.locator('#cartes-enseignant tbody tr').count(), 0);
  assert.equal(await reessayer.isVisible(), false);
  // Réponse illisible (une page HTML à la place du JSON), puis réponse sans liste : état « erreur », pas d'exception.
  for (const reponse of [{ status: 200, type: 'text/html', body: '<!DOCTYPE html><p>maintenance</p>' }, { status: 200, body: { ok: true } }]) {
    api.forcer = (req, url) => (url.pathname === '/api/buildiot/cartes' ? reponse : null);
    await p.getByRole('button', { name: 'Actualiser' }).click();
    await p.getByText("La liste n'a pas pu être chargée.").waitFor();
    api.forcer = null;
    await reessayer.click();
    await p.getByRole('button', { name: 'Actualiser' }).waitFor();
  }
});

test('vue enseignant sans JavaScript : un seul message, pas de « Chargement… » ; page hors des moteurs de recherche', async (t) => {
  const { p } = await page(t, { porte: false, contexte: { javaScriptEnabled: false } });
  await p.goto(`${base}/compte/cartes/`);
  // (Playwright coupe l'exécution des scripts, pas l'analyse : le contenu de <noscript> reste du texte.)
  assert.match(await p.locator('#cartes-enseignant noscript').textContent(), /Cette page a besoin de JavaScript\./);
  assert.equal(await p.locator('#cartes-enseignant [data-etat]:visible').count(), 0, 'aucun autre message d’état affiché');
  assert.equal(await p.getByText('Chargement…', { exact: true }).isVisible(), false, '« Chargement… » masqué sans JavaScript');
  assert.equal(await p.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
});
