// Publication : règles de deploy/.htaccess, PDF produits par scripts/pdf.py, page 404.
// Lancer après « npm run build » et « npm run pdf » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { controlerHtaccess, controlerPremierePage, adressesExternesCss, fluxDuPdf } from '../scripts/controles/publication.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const GUIDES = ['commun', 'msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];
const HTACCESS = readFileSync(join(RACINE, 'deploy/.htaccess'), 'utf8');

// ---------- sans navigateur ----------

test('.htaccess : le fichier du dépôt passe le contrôle', () => {
  assert.deepEqual(controlerHtaccess(HTACCESS), []);
});

test('.htaccess : un cache d\'une heure sur les scripts, une page 404 oubliée ou un formulaire externe sont refusés', () => {
  const cacheLong = HTACCESS.replace('"\\.(html|css|js|json|txt)$"', '"\\.(html)$"') + '\n<FilesMatch "\\.(css|js)$">\n  Header set Cache-Control "public, max-age=3600"\n</FilesMatch>\n';
  const e1 = controlerHtaccess(cacheLong);
  assert.ok(e1.some((e) => e.includes('.css') && e.includes('no-cache')), e1.join(' | '));
  assert.ok(e1.some((e) => e.includes('.js') && e.includes('no-cache')), e1.join(' | '));
  assert.ok(e1.some((e) => e.includes('aucune règle de cache pour les fichiers .json')), e1.join(' | '));
  const e2 = controlerHtaccess(HTACCESS.replace(/^ErrorDocument.*$/m, ''));
  assert.ok(e2.some((e) => e.includes('ErrorDocument 404')), e2.join(' | '));
  const e3 = controlerHtaccess(HTACCESS.replace(`form-action 'self'"`, `form-action 'self' https://foretmap.olution.info"`));
  assert.ok(e3.some((e) => e.includes('form-action')), e3.join(' | '));
});

test('sommaire imprimé : une double numérotation est reconnue', () => {
  assert.deepEqual(controlerPremierePage(['Sommaire', '1. Comment lire ce guide … 2', 'Étape 1 : résistances et diodes … 4', '1 / 25']), []);
  assert.equal(controlerPremierePage(['1.', 'Ouverture : ce que tu poses … 2', '2.', 'Étape 1 : résistances … 4']).length, 2, 'numéro de liste seul sur sa ligne');
  assert.equal(controlerPremierePage(['1. 1. Comment lire ce guide … 2']).length, 1);
  assert.equal(controlerPremierePage(['2. Étape 1 : résistances et diodes … 4']).length, 1);
});

test('feuilles de style : une adresse externe est reconnue, pas une adresse du site', () => {
  assert.deepEqual(adressesExternesCss("@font-face { src: url('/polices/cabin-latin-400-normal.woff2') } /* url(https://exemple.org/x) */"), []);
  assert.equal(adressesExternesCss('a { background: url(https://exemple.org/x.png) }').length, 1);
  assert.equal(adressesExternesCss('a { background: url("//exemple.org/x.png") }').length, 1);
  assert.equal(adressesExternesCss("@import 'autre.css';").length, 1);
});

test('PDF : pages, poids, liens vers le vrai site, sommaire sans double numérotation', () => {
  const index = JSON.parse(readFileSync(join(SITE, 'pdf', 'index.json'), 'utf8'));
  const annonce = Number(readFileSync(join(SITE, 'imprimer', 'index.html'), 'utf8').match(/moins de (\d+) Mo/)?.[1]);
  assert.ok(annonce > 0, '/imprimer/ annonce le poids maximal des PDF');
  for (const g of GUIDES) {
    const nom = `guide-${g}.pdf`;
    const fichier = join(SITE, 'pdf', nom);
    const fiche = index[nom];
    assert.ok(fiche, `${nom} décrit dans pdf/index.json`);
    assert.ok(fiche.pages >= 10, `${nom} : ${fiche.pages} pages`);
    assert.equal(fiche.octets, statSync(fichier).size, `${nom} : poids de pdf/index.json à jour`);
    assert.ok(fiche.octets < annonce * 1e6, `${nom} pèse moins que les ${annonce} Mo annoncés`);
    assert.deepEqual(controlerPremierePage(fiche.premiere_page), [], `${nom} : sommaire`);
    assert.ok(fiche.premiere_page.some((l) => /^Carte n3-universal rev \d+\.\d+/.test(l)), `${nom} : révision de la carte en couverture`);
    const contenu = fluxDuPdf(readFileSync(fichier));
    assert.equal((contenu.match(/\/Type\s*\/Page\b/g) || []).length, fiche.pages, `${nom} : nombre de pages`);
    assert.ok(!contenu.includes('buildiot.local'), `${nom} : aucun lien vers l'hôte fictif`);
    if (g !== 'commun') assert.match(contenu, /https:\/\/buildiot\.olution\.info\/img\//, `${nom} : les images d'étape mènent au vrai site`);
  }
});

test('révision de la carte : lue dans les données, écrite de la même façon dans les cinq guides', () => {
  const brut = JSON.parse(readFileSync(join(RACINE, 'source/n3u/msp1/etapes.json'), 'utf8')).revision_carte;
  const attendu = brut.replace(/^(\d+\.\d+)\.0$/, '$1');
  for (const g of GUIDES) {
    const html = readFileSync(join(SITE, 'guide', g, 'index.html'), 'utf8');
    assert.equal(html.match(/<span class="rev-carte">([^<]*)<\/span>/)?.[1], attendu, `/guide/${g}/`);
  }
  // La marge haute des pages imprimées reprend cette valeur : plus de « rev 0.3 » en dur dans la feuille d'impression.
  const css = readFileSync(join(RACINE, 'src/assets/css/imprimer.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/rev \d/.test(css), 'imprimer.css ne contient plus de numéro de révision');
  const gabarit = readFileSync(join(RACINE, 'src/guide/guide.njk'), 'utf8');
  assert.ok(!/rev \d/.test(gabarit), 'guide.njk ne contient plus de numéro de révision');
  assert.ok(readFileSync(join(SITE, 'guide/msp1/index.html'), 'utf8').includes(`@page { @top-right { content: 'n3-universal rev ${attendu}'; } }`), 'marge haute des pages imprimées');
});

test('images d\'étape : toutes celles que les pages citent sont publiées (src, href et srcset)', () => {
  for (const g of GUIDES.filter((x) => x !== 'commun')) {
    const html = readFileSync(join(SITE, 'guide', g, 'index.html'), 'utf8');
    const citees = new Set([...html.matchAll(new RegExp(`/img/${g}/[a-z0-9-]+-\\d+\\.webp`, 'g'))].map((m) => m[0]));
    assert.ok(citees.size >= 20, `/guide/${g}/ cite ${citees.size} images d'étape`);
    // La page Cavaliers cite aussi la carte terminée vue de dessus et l'image de l'étape 8.
    for (const nom of ['carte-terminee-dessus', 'etape-8-devkit-cavaliers-entretoises']) for (const l of [800, 1600]) citees.add(`/img/${g}/${nom}-${l}.webp`);
    for (const c of citees) assert.ok(statSync(join(SITE, c), { throwIfNoEntry: false })?.isFile(), `${c} publiée`);
  }
});

test('licences : /licences.txt cite chaque fichier tiers servi et donne les textes de licence', () => {
  const texte = readFileSync(join(SITE, 'licences.txt'), 'utf8');
  for (const f of ['/js/alpine.min.js', '/js/model-viewer.min.js', '/js/meshopt_decoder.js', '/polices/cabin-latin-*.woff2', '/polices/raleway-latin-*.woff2']) {
    assert.ok(texte.includes(f), `${f} cité`);
    assert.ok(statSync(join(SITE, f.replace('*', '400-normal').replace('raleway-latin-400', 'raleway-latin-500')), { throwIfNoEntry: false })?.isFile(), `${f} servi par le site`);
  }
  for (const mot of ['Apache License', 'SIL OPEN FONT LICENSE', 'The Cabin Project Authors', 'The Raleway Project Authors', 'three.js authors', 'BSD 3-Clause License', 'Arseny Kapoulkine']) {
    assert.ok(texte.includes(mot), `texte de licence : « ${mot} »`);
  }
  assert.ok(!/&[a-z]+;|&#\d+;/.test(texte), 'texte brut, sans entité HTML');
});

// ---------- dans le navigateur ----------

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const CSP = HTACCESS.match(/Content-Security-Policy "([^"]+)"/)[1];
let serveur, base, navigateur;

before(async () => {
  // Comme Apache avec « ErrorDocument 404 /404.html » : une adresse inconnue rend la page 404 du site, code 404.
  serveur = createServer(async (req, res) => {
    let f = join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let code = 200;
    try {
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
      await stat(f);
    } catch {
      f = join(SITE, '404.html');
      code = 404;
    }
    res.writeHead(code, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'content-security-policy': CSP });
    res.end(await readFile(f));
  });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

test('page 404 : une adresse inconnue donne la page du site, avec menu et liens de retour qui marchent', async (t) => {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => ctx.close());
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(`pageerror : ${e.message}`));
  const adresse = `${base}/piece/msp1/R999/`; // pièce qui n'existe pas, adresse « profonde »
  p.on('response', (r) => { if (r.status() >= 400 && r.url() !== adresse) erreurs.push(`HTTP ${r.status()} : ${r.url()}`); });
  const reponse = await p.goto(adresse, { waitUntil: 'networkidle' });
  assert.equal(reponse.status(), 404);
  assert.equal(await p.locator('h1').innerText(), 'Page introuvable');
  assert.ok(await p.locator('nav[aria-label="Modes"] a').count() >= 4, 'menu du site présent');
  const liens = await p.locator('main .tuile').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.ok(liens.length >= 4 && liens.includes('/') && liens.includes('/souder/'), `liens de retour : ${liens}`);
  for (const l of liens) {
    assert.ok(l.startsWith('/'), `lien absolu : ${l}`);
    assert.equal((await p.request.get(base + l)).status(), 200, `le lien ${l} mène à une page`);
  }
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, 'pas de défilement horizontal');
  assert.deepEqual(erreurs, [], 'aucune erreur (styles, images et scripts chargés malgré l\'adresse profonde)');
});

test('poids des PDF : annoncé à côté des liens, à l\'écran seulement', async (t) => {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => ctx.close());
  const p = await ctx.newPage();
  await p.goto(`${base}/imprimer/`);
  assert.match(await p.locator('main').innerText(), /Chaque PDF pèse moins de \d+ Mo\./);
  await p.goto(`${base}/guide/msp1/`);
  const entete = p.locator('.guide-entete');
  assert.match(await entete.innerText(), /PDF à imprimer \(moins de \d+ Mo\)/);
  await p.emulateMedia({ media: 'print' });
  assert.doesNotMatch(await entete.innerText(), /PDF à imprimer/, 'lien et poids absents de la page imprimée');
  assert.match(await entete.innerText(), /Carte n3-universal rev \d+\.\d+/);
});
