// Connexion ForêtMap et synchronisation de l'avancement (J4), dans un vrai navigateur.
// L'API de ForêtMap est simulée par une route Playwright : aucun appel réseau réel.
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const API = 'https://foretmap.olution.info';
const JETON = 'jeton-de-test.ne-doit-jamais-etre-range.0123456789';
let serveur, base, navigateur;

before(async () => {
  serveur = createServer(async (req, res) => {
    let f = join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' });
      res.end(await readFile(f));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** API ForêtMap simulée : état modifiable par le test, requêtes consignées. */
function simulerApi(ctx, options = {}) {
  const api = { enLigne: true, connecte: false, enseignant: false, mfa: false, cartes: {}, requetes: [], puts: [], depart: null, ...options };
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
    api.requetes.push({ methode: req.method(), chemin: url.pathname, auth: req.headers().authorization || null });
    const json = (status, corps) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(corps) });
    const autorise = req.headers().authorization === `Bearer ${JETON}` && api.connecte;
    const session = () => ({ connecte: true, jeton: JETON, expireDans: 3600, utilisateur: { prenom: 'Camille', enseignant: api.enseignant } });
    const p = url.pathname;
    if (p === '/api/auth/google/start') {
      api.depart = url;
      if (!api.mfa) api.connecte = true;
      return route.fulfill({ status: 302, headers: { location: `${base}/#foretmap=${api.mfa ? 'code' : 'connecte'}` } });
    }
    if (p === '/api/buildiot/etat') return json(200, { ok: true, v: 1, google: true });
    if (p === '/api/buildiot/session' && req.method() === 'POST') return json(200, api.connecte ? session() : { connecte: false });
    if (p === '/api/buildiot/session' && req.method() === 'DELETE') {
      api.connecte = false;
      return json(200, { ok: true });
    }
    if (p === '/api/buildiot/session/code') {
      if (JSON.parse(req.postData() || '{}').code !== '123456') return json(401, { error: 'Code incorrect ou déjà utilisé', code: 'MFA_CODE_INVALID' });
      api.connecte = true;
      return json(200, session());
    }
    const m = p.match(/^\/api\/buildiot\/avancement\/([^/]+)\/([^/]+)$/);
    if (m) {
      if (!autorise) return json(401, { error: 'Connexion requise' });
      const cle = `${decodeURIComponent(m[1])}:${decodeURIComponent(m[2])}`;
      if (req.method() === 'GET') return json(200, { etat: api.cartes[cle] || null });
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

async function page(t, options) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const api = simulerApi(ctx, options);
  // Porte d'entrée des tests : hors du site publié, compte.js n'appelle l'API que si on la lui donne.
  if (options?.porte !== false) await ctx.addInitScript((api) => (window.__buildiotApi = api), API);
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
    await ctx.close();
  });
  return { p, api };
}

const barre = (p) => p.locator('.barre-prog').innerText();
const attendre = async (cond, ms = 6000) => {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await cond()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
};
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

test('hors du site publié (copie locale) : aucune requête vers ForêtMap, bouton masqué', async (t) => {
  const { p, api } = await page(t, { porte: false });
  const vues = [];
  p.on('request', (r) => {
    if (r.url().startsWith(API)) vues.push(r.url());
  });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.lots .lot button.btn.grand').first().click();
  await p.goto(`${base}/compte/cartes/`);
  await p.getByText("Le service ForêtMap ne répond pas").waitFor();
  assert.deepEqual(vues, [], 'aucune requête');
  assert.equal(api.requetes.length, 0);
  assert.equal(await p.locator('#connexion').isVisible(), false);
});

test('API injoignable : bouton masqué, mode Souder intact hors connexion', async (t) => {
  const { p } = await page(t, { enLigne: false });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.lots .lot button.btn.grand').first().click();
  assert.match(await barre(p), /^1\//);
  await p.waitForTimeout(800);
  assert.equal(await p.locator('#connexion').isVisible(), false, 'bouton masqué');
  await p.reload();
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^1\//, 'avancement gardé dans le navigateur');
  assert.ok(await p.evaluate(() => !!localStorage.getItem('buildiot:v1:msp1:7')), 'clé buildiot:v1:<profil>:<carte> inchangée');
});

test('API disponible, non connecté : bouton visible, rien n’est envoyé', async (t) => {
  const { p, api } = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).waitFor();
  await p.getByRole('button', { name: "C'est parti" }).click();
  await p.locator('.lots .lot button.btn.grand').first().click();
  await p.waitForTimeout(2000);
  assert.equal(api.puts.length, 0, 'aucun envoi sans connexion');
  assert.ok(!api.requetes.some((r) => r.auth), 'aucun jeton envoyé');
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
  assert.ok(api.requetes.some((r) => r.methode === 'DELETE' && r.chemin === '/api/buildiot/session'));
  await jetonNullePart(p);
});

test('synchronisation : état plus récent récupéré à l’ouverture, chaque geste envoyé', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: ['D5', 'D11', 'D12'] });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await attendre(async () => /^3\//.test(await barre(p).catch(() => ''))), 'état du serveur affiché');
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('buildiot:v1:msp1:7')).posees), ['D5', 'D11', 'D12']);
  // souder.js reste sur l'écran de départ quand l'état arrive par « avancement:maj ».
  const parti = p.getByRole('button', { name: "C'est parti" });
  if (await parti.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await parti.click();
  await p.locator('.lots .lot button.btn.grand').first().click();
  assert.ok(await attendre(() => api.puts.length > 0), 'état envoyé après le délai');
  const envoye = api.puts.at(-1);
  assert.equal(envoye.posees.length > 3, true);
  assert.ok(api.requetes.filter((r) => r.chemin.startsWith('/api/buildiot/avancement')).every((r) => r.auth === `Bearer ${JETON}`));
  await jetonNullePart(p);
});

test('dernier écrit gagne : un 409 remplace l’affichage par l’état du serveur', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await attendre(() => api.puts.length > 0);
  // Une autre équipe (autre appareil) a avancé entre-temps, avec un horodatage plus récent.
  const futur = new Date(Date.now() + 60000).toISOString();
  api.cartes['msp1:7'] = etatCarte({ posees: ['D5', 'D11', 'D12', 'R20'], maj: futur });
  await p.locator('.lots .lot button.btn.grand').first().click();
  assert.ok(await attendre(async () => /^4\//.test(await barre(p))), 'état du serveur repris');
});

test('appareil en avance : le site dit de régler l’heure, tant que l’envoi est refusé', async (t) => {
  const { p, api } = await page(t, { connecte: true });
  api.cartes['msp1:7'] = etatCarte({ posees: ['D5', 'D11', 'D12'], maj: new Date(Date.now() - 60000).toISOString() });
  // L'horloge de l'appareil avance de dix minutes ; celle du serveur simulé est juste.
  await p.addInitScript(() => {
    const vraie = Date.now.bind(Date);
    const D = Date;
    window.__avance = 10 * 60000;
    window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [vraie() + window.__avance]));
      }
      static now() {
        return vraie() + window.__avance;
      }
    };
  });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.ok(await attendre(async () => /^3\//.test(await barre(p).catch(() => ''))), 'état du serveur affiché');
  const parti = p.getByRole('button', { name: "C'est parti" });
  if (await parti.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await parti.click();
  await p.locator('.lots .lot button.btn.grand').first().click();
  const msg = p.locator('.alerte-sync');
  await p.locator('.alerte-sync', { hasText: "L'heure de cet appareil est en avance" }).waitFor();
  assert.deepEqual(api.cartes['msp1:7'].posees, ['D5', 'D11', 'D12'], 'poses du serveur intactes');
  // Souder défile tout seul jusqu'à l'étape : le message doit rester à l'écran.
  const aLEcran = () => msg.evaluate((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
  await p.waitForTimeout(1000);
  assert.ok((await p.evaluate(() => scrollY)) > 200, 'page défilée');
  assert.equal(await aLEcran(), true, 'message à l’écran');
  // Heure réglée : le geste suivant part, et le message s'efface.
  await p.evaluate(() => (window.__avance = 0));
  await p.locator('.lots .lot button.btn.grand').first().click();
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
  await jetonNullePart(p);
});

test('erreur de connexion renvoyée par ForêtMap : message clair, pas de session', async (t) => {
  const { p } = await page(t);
  await p.goto(`${base}/#oauth_error=oauth_email_not_allowed&mode=student`);
  await p.locator('[data-message]', { hasText: "adresse de l'établissement" }).waitFor();
  assert.ok(!p.url().includes('oauth_error'), 'fragment effacé');
  assert.equal(await p.getByRole('button', { name: 'Se connecter avec ForêtMap' }).isVisible(), true);
});

test('vue enseignant : fait/total et verrou par carte ; refusée à un élève', async (t) => {
  const html = await readFile(join(SITE, 'compte/cartes/index.html'), 'utf8');
  const donnees = JSON.parse(html.match(/id="donnees-cartes">([\s\S]*?)<\/script>/)[1]);
  const msp1 = donnees.profils.msp1;
  const controles = {};
  for (const c of msp1.controles.filter((x) => !x.sousTension)) for (let i = 0; i < c.n; i++) controles[`${c.id}.${i}`] = true;
  const { p, api } = await page(t, { connecte: true, enseignant: true });
  api.cartes['msp1:7'] = etatCarte({ posees: msp1.pieces, entree: 'j1', controles });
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
