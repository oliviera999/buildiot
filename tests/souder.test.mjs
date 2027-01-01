// Non-régression du mode Souder dans un vrai navigateur (Playwright + node:test).
// Lancer après « npm run build » : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import vm from 'node:vm';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];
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

// Données du mode Souder d'un profil, lues dans la page construite (même objet que « donnees-souder »).
const donnees = (profil) => JSON.parse(readFileSync(join(SITE, 'souder', profil, 'index.html'), 'utf8').match(/id="donnees-souder">([\s\S]*?)<\/script>/)[1]);
const refsDe = (d) => d.etapes.flatMap((e) => e.lots.flatMap((l) => l.refs));
// État d'une carte déjà démarrée (« C'est parti » touché), à compléter.
const etatCarte = (profil, carte, plus = {}) => ({ v: 1, profil, carte: String(carte), depart: true, entree: null, posees: [], pasRecues: [], controles: {}, maj: new Date().toISOString(), ...plus });
const cle = (profil, carte) => `buildiot:v1:${profil}:${carte}`;

// horloge : vrai pour les essais qui posent beaucoup de lots (voir poserVite).
async function page(t, { horloge = false, ...opts } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const p = await ctx.newPage();
  if (horloge) await p.clock.install(); // le temps s'écoule normalement ; poserVite() l'avance
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  // Alpine signale une expression cassée par un avertissement dans la console : c'est aussi une erreur.
  p.on('console', (m) => { if (/Alpine Expression Error/.test(m.text())) erreurs.push(m.text().slice(0, 200)); });
  t.after(async () => {
    assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
    await ctx.close();
  });
  return p;
}
// Range des valeurs dans le stockage du navigateur avant d'ouvrir une page (objet : enregistré en JSON ; texte : tel quel).
async function semer(p, valeurs) {
  await p.goto(`${base}/page-vide-pour-le-stockage`); // 404 sans contenu : donne seulement l'origine
  await p.evaluate((v) => { for (const [k, x] of Object.entries(v)) localStorage.setItem(k, typeof x === 'string' ? x : JSON.stringify(x)); }, valeurs);
}
const lire = (p, profil = 'msp1', carte = '7') => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), cle(profil, carte));
const barre = (p) => p.locator('.barre-prog').innerText();
const bouton = (p) => p.locator('.lots .lot button.btn.grand').first();
// Après une pose, la liste ne reçoit plus les appuis pendant 400 ms (garde contre le double appui).
// poser : attend la fin de cette garde, puis pose le premier lot affiché (temps réel).
const poser = async (p) => {
  await p.waitForFunction(() => !document.querySelector('.lots.garde'));
  await bouton(p).click();
};
// poserVite : pour poser beaucoup de lots sans attendre 400 ms à chaque fois, l'horloge de la page
// (page(t, { horloge: true })) est avancée d'une seconde après chaque pose.
const poserVite = async (p) => {
  await bouton(p).click();
  await p.clock.fastForward(1000);
};
const etapeVisible = (p) => p.locator('.etape-tete:visible .etape-num').first().innerText();

for (const profil of PROFILS) {
  test(`${profil} : carte 7, une étape avec une pièce pas reçue, rechargement`, async (t) => {
    const p = await page(t, { horloge: true });
    await p.goto(`${base}/souder/${profil}/?carte=7`);
    // dernière pièce de l'étape 1 (d'alimentation ou non) → « pas encore reçue »
    const bascule = p.locator('.depart-etape').first().locator('.ref-bascule').last();
    const ref = (await bascule.innerText()).trim();
    await bascule.click();
    // question d'entrée : seulement sur les profils qui en ont une (pas msp1)
    if (await p.locator('.option input').count()) await p.locator('.option input').first().check();
    await p.getByRole('button', { name: "C'est parti" }).click();
    await p.locator('.barre-prog').waitFor();
    const avant = await barre(p);
    assert.match(avant, /^0\//);
    // poser toute l'étape 1 : tant que l'étape affichée est la 1, il reste un bouton de pose
    // (dès que le dernier lot est posé, la page passe seule à l'étape suivante)
    const lots = donnees(profil).etapes[0].lots.length;
    for (let i = 0; i < lots && (await etapeVisible(p)) === '1'; i++) await poserVite(p);
    assert.notEqual(await etapeVisible(p), '1', 'étape 1 quittée : plus rien à y poser');
    const apres = await barre(p);
    assert.notEqual(apres, avant);
    await p.reload();
    await p.locator('.barre-prog').waitFor();
    assert.equal(await barre(p), apres, 'état conservé après rechargement');
    await p.getByRole('button', { name: /À reprendre/ }).click();
    assert.ok(await p.locator('.reprendre li', { hasText: ref }).count(), `${ref} attend dans « À reprendre »`);
  });
}

test('msp1 : le verrou s’ouvre avec les pièces d’alimentation et C1 à C7, se referme sinon', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  // tout est posé sauf une pièce d'alimentation : le verrou la réclame
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: refsDe(d).filter((r) => r !== 'U1') }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^85\/86 · prochaine : U1/);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  assert.match(await p.locator('.verrou-panneau').innerText(), /1 pièce d'alimentation pas encore posée : U1/);
  assert.equal(await p.locator('.controle.bloque').count(), 2, 'C8 et C9 verrouillés');
  await p.locator('.barre-prog').click();
  await bouton(p).click();
  assert.match(await barre(p), /^86\/86 · tout est posé/);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  assert.equal(await p.locator('.verrou.ouvert').count(), 0, 'pièces posées, contrôles à faire : verrou fermé');
  const cases = p.locator('.controle:not(.bloque) .case-controle input:not([disabled])');
  const aCocher = d.controles.filter((c) => !c.sousTension).reduce((n, c) => n + c.cases.length, 0);
  for (let i = 0; i < aCocher; i++) {
    assert.equal(await p.locator('.verrou.ouvert').count(), 0, `verrou fermé avant la case ${i + 1}`);
    await p.locator('.case-controle input:not([disabled]):not(:checked)').first().check();
  }
  assert.ok(await p.locator('.verrou.ouvert').count(), 'verrou ouvert');
  assert.equal(await p.locator('.controle.bloque').count(), 0, 'C8 et C9 accessibles');
  await cases.first().uncheck();
  assert.equal(await p.locator('.verrou.ouvert').count(), 0, 'verrou refermé');
});

// ---------- plusieurs cartes du même profil (SOU-01), retour d'une fiche (TRA-04) ----------
test('deuxième carte du même profil : « Nouvelle carte » demande le numéro, la première reste intacte', async (t) => {
  const p = await page(t);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: ['D5'] }) });
  await p.goto(`${base}/souder/`);
  await p.locator('.tuile[href="/souder/msp1/?nouvelle=1"]').click();
  await p.getByLabel('Numéro de la carte').waitFor({ state: 'visible' });
  assert.equal(await p.locator('.barre-prog').count(), 0, 'la carte 7 n’est pas rouverte d’office');
  // les cartes déjà commencées de ce profil sont proposées sous le formulaire
  assert.match(await p.locator('.cartes-commencees').innerText(), /carte 7\s*· 1\/86/);
  await p.getByLabel('Numéro de la carte').fill('8');
  await p.getByRole('button', { name: 'Ouvrir la carte' }).click();
  await p.getByRole('button', { name: "C'est parti" }).click();
  assert.equal((await p.locator('.barre-carte').innerText()).trim(), 'carte 8', 'le numéro de la carte ouverte est dans la barre');
  assert.match(await barre(p), /^0\/86/);
  assert.equal(new URL(p.url()).search, '?carte=8');
  assert.equal((await lire(p, 'msp1', '8')).depart, true);
  assert.deepEqual((await lire(p, 'msp1', '7')).posees, ['D5'], 'carte 7 intacte');
  // depuis le même écran, on peut aussi reprendre la carte 7
  await p.goto(`${base}/souder/msp1/?nouvelle=1`);
  await p.locator('.cartes-commencees button', { hasText: 'carte 7' }).click();
  assert.match(await barre(p), /^1\/86/);
  assert.equal((await p.locator('.barre-carte').innerText()).trim(), 'carte 7');
});

test('reprise sans clic : sans numéro dans l’adresse, la carte la plus récente du profil s’ouvre', async (t) => {
  const p = await page(t);
  await semer(p, {
    [cle('msp1', 'r1')]: etatCarte('msp1', 'r1', { posees: ['D5'], maj: '2026-01-01T10:00:00.000Z' }),
    [cle('msp1', 'r2')]: etatCarte('msp1', 'r2', { posees: ['D5', 'D11'], maj: '2026-01-02T10:00:00.000Z' }),
    [cle('n3pp', 'r3')]: etatCarte('n3pp', 'r3', { maj: '2026-01-03T10:00:00.000Z' }),
  });
  await p.goto(`${base}/souder/msp1/`);
  await p.locator('.barre-prog').waitFor();
  assert.equal((await p.locator('.barre-carte').innerText()).trim(), 'carte r2');
  assert.match(await barre(p), /^2\/86/);
});

test('retour d’une fiche : la même carte, la même vue et la même étape (mémoire de l’onglet)', async (t) => {
  const p = await page(t);
  await semer(p, {
    [cle('msp1', 'r1')]: etatCarte('msp1', 'r1', { posees: ['D5'], maj: '2026-01-01T10:00:00.000Z' }),
    [cle('msp1', 'r2')]: etatCarte('msp1', 'r2', { posees: ['D5', 'D11'], maj: '2026-01-02T10:00:00.000Z' }),
  });
  // carte r1 (la moins récente), étape 4 choisie à la main, puis une fiche
  await p.goto(`${base}/souder/msp1/?carte=r1`);
  await p.locator('.etapes-puces .puce', { hasText: /^4$/ }).click();
  assert.equal(await etapeVisible(p), '4');
  await p.locator('.lots a.lien-fiche').first().click();
  await p.locator('.fiche-retour a').click(); // lien « Revenir au mode Souder » : /souder/msp1/ sans numéro
  await p.locator('.barre-prog').waitFor();
  assert.equal((await p.locator('.barre-carte').innerText()).trim(), 'carte r1', 'pas la carte r2, plus récente');
  assert.equal(new URL(p.url()).searchParams.get('carte'), 'r1');
  assert.equal(await etapeVisible(p), '4', 'étape consultée retrouvée');
  // bouton Retour du navigateur depuis une fiche, cette fois depuis l'écran des contrôles
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  await p.goto(`${base}/piece/msp1/D5/`);
  await p.goBack();
  await p.locator('.verrou-panneau').waitFor({ state: 'visible' });
  assert.equal((await p.locator('.barre-carte').innerText()).trim(), 'carte r1');
  // « Changer de carte » puis « Reprendre » : on repart de la première étape incomplète
  await p.getByRole('link', { name: 'Changer de carte' }).click();
  await p.locator('.tuile[href="/souder/msp1/?carte=r1"]').click();
  await p.locator('.barre-prog').waitFor();
  assert.equal(await etapeVisible(p), '1');
  // un autre onglet (autre mémoire) ouvre la carte la plus récente
  const q = await p.context().newPage();
  await q.goto(`${base}/souder/msp1/`);
  await q.locator('.barre-prog').waitFor();
  assert.equal((await q.locator('.barre-carte').innerText()).trim(), 'carte r2');
});

// ---------- double appui (SOU-04) ----------
test('double appui rapide : une seule pièce posée, même quand le lot suivant remonte sous le doigt', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  // étapes 1 à 3 et Q8 posés : restent TP1 à TP4, quatre lots de même hauteur (pièces d'alimentation)
  const posees = [...d.etapes.filter((e) => e.n < 4).flatMap((e) => e.lots.flatMap((l) => l.refs)), 'Q8'];
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await bouton(p).scrollIntoViewIfNeeded();
  const avant = await barre(p);
  assert.match(avant, /prochaine : TP1/);
  const b = await bouton(p).boundingBox();
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await p.mouse.click(x, y);
  await p.mouse.click(x, y); // second appui au même point, tout de suite
  assert.match(await barre(p), /prochaine : TP2/, 'une seule pose : TP1');
  assert.deepEqual((await lire(p)).posees.slice(posees.length), ['TP1']);
  // 400 ms plus tard, un nouvel appui au même endroit pose bien la suivante
  await p.waitForTimeout(450);
  await p.mouse.click(x, y);
  assert.match(await barre(p), /prochaine : TP3/);
  // un appui normal (Playwright attend que le bouton reçoive l'appui) n'est jamais perdu
  await bouton(p).click();
  await poser(p);
  assert.match(await barre(p), /prochaine : (?!TP)/, 'TP3 et TP4 posées');
});

// ---------- pièce notée posée par erreur (SOU-03) ----------
test('« Remettre à poser » : après un rechargement, une pièce posée par erreur revient dans la liste', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await bouton(p).click(); // D5
  await poser(p); // D11
  assert.match(await barre(p), /^2\/86 · prochaine : D12/);
  await p.reload();
  await p.locator('.barre-prog').waitFor();
  assert.equal(await p.locator('.annonce .btn:visible').count(), 0, 'après rechargement, plus rien à « Annuler »');
  await p.locator('.lots-faits summary').click();
  await p.locator('.lots-faits li', { hasText: 'D5' }).getByRole('button', { name: /Remettre à poser/ }).click();
  assert.match(await barre(p), /^1\/86 · prochaine : D5/);
  assert.deepEqual((await lire(p)).posees, ['D11']);
  assert.ok(await p.locator('.lots .lot .lot-refs', { hasText: /^D5$/ }).isVisible(), 'le lot D5 est revenu dans la liste');
  assert.match(await p.locator('.annonce').innerText(), /D5 : remise à poser/);
  // ce geste s'annule comme les autres
  await p.getByRole('button', { name: 'Annuler' }).click();
  assert.match(await barre(p), /^2\/86 · prochaine : D12/);
  assert.deepEqual([...(await lire(p)).posees].sort(), ['D11', 'D5']);
});

test('« Remettre à poser » dans un lot en partie posé (« Poser X seule »)', async (t) => {
  const p = await page(t);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: ['D5', 'D11', 'D12'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  const lot = p.locator('.lots .lot').first(); // R20, R21
  assert.equal(await lot.getByRole('button', { name: /Remettre à poser/ }).count(), 0, 'rien de posé dans ce lot : pas de bouton');
  await lot.getByRole('button', { name: 'Rôle de chaque pièce' }).click();
  await lot.getByRole('button', { name: 'Poser R21 seule' }).click();
  assert.match(await barre(p), /^4\/86 · prochaine : R20/);
  assert.match(await lot.locator('.lot-refs').innerText(), /^R20$/);
  assert.match(await lot.locator('.lot-posees').innerText(), /R21/);
  await p.waitForFunction(() => !document.querySelector('.lots.garde'));
  await lot.getByRole('button', { name: /Remettre à poser/ }).click();
  assert.match(await barre(p), /^3\/86 · prochaine : R20/);
  assert.match(await lot.locator('.lot-refs').innerText(), /^R20, R21$/);
  assert.deepEqual((await lire(p)).posees, ['D5', 'D11', 'D12']);
});

// ---------- stockage plein ou indisponible (SOU-07) ----------
test('stockage plein en cours de route : le bandeau s’affiche, puis s’efface quand l’écriture remarche', async (t) => {
  const p = await page(t);
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await bouton(p).click();
  assert.equal(await p.locator('.alerte-stockage').isVisible(), false);
  // à partir de maintenant, le navigateur refuse d'écrire l'avancement
  await p.evaluate(() => {
    window.__ecrire = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage) throw new DOMException('plein', 'QuotaExceededError');
      return window.__ecrire.call(this, k, v);
    };
  });
  await poser(p);
  assert.match(await barre(p), /^2\/86/, 'la pose est affichée');
  assert.equal(await p.locator('.alerte-stockage').isVisible(), true, 'le bandeau prévient');
  assert.match(await p.locator('.annonce').innerText(), /pas enregistré dans ce navigateur/);
  assert.equal((await lire(p)).posees.length, 1, 'seule la première pose est gardée');
  await p.evaluate(() => { Storage.prototype.setItem = window.__ecrire; });
  await poser(p);
  assert.equal(await p.locator('.alerte-stockage').isVisible(), false, 'écriture réussie : bandeau effacé');
  assert.equal((await lire(p)).posees.length, 3);
});

test('stockage indisponible dès l’ouverture : bandeau affiché, la page marche en mémoire', async (t) => {
  const p = await page(t);
  await p.addInitScript(() => {
    Storage.prototype.setItem = function () { throw new DOMException('refusé', 'SecurityError'); };
  });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.equal(await p.locator('.alerte-stockage').isVisible(), true);
  await p.getByRole('button', { name: "C'est parti" }).click();
  await bouton(p).click();
  assert.match(await barre(p), /^1\/86/);
});

// ---------- pièces en gris sur l'image d'étape ----------
// Sert à la page des données de Souder modifiées (même méthode que tests/habillage.test.mjs).
async function donneesModifiees(p, profil, modifier) {
  await p.route(new RegExp(`/souder/${profil}/(\\?.*)?$`), async (route) => {
    const rep = await route.fetch();
    const html = (await rep.text()).replace(/(<script type="application\/json" id="donnees-souder">)([\s\S]*?)(<\/script>)/, (_, a, json, c) => {
      const d = JSON.parse(json);
      modifier(d);
      return a + JSON.stringify(d).replace(/</g, '\\u003c') + c;
    });
    await route.fulfill({ response: rep, body: html });
  });
}

test('sous l’image d’étape : les emplacements gris laissés vides sur le profil sont nommés (champ « vides »)', async (t) => {
  const p = await page(t);
  await donneesModifiees(p, 'msp1', (d) => {
    for (const e of d.etapes) delete e.vides;
    d.etapes[0].vides = ['R3', 'D9', 'R1', 'R2', 'D8', 'R10', 'R4'];
    d.etapes[1].vides = [];
  });
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  const note = p.locator('.image-gris:visible');
  await note.waitFor();
  assert.equal((await note.innerText()).replace(/\s+/g, ' ').trim(), 'En gris sur l\'image et pas dans la liste ? Ces emplacements restent vides sur msp1 : D8, D9, R1 à R4, R10. Les autres pièces grises se posent à une autre étape.');
  // placée juste sous l'image de l'étape
  const [image, texte] = [await p.locator('.image-etape:visible').boundingBox(), await note.boundingBox()];
  assert.ok(texte.y >= image.y + image.height && texte.y - (image.y + image.height) < 40, 'juste sous l’image');
  // étape sans emplacement vide (liste vide ou champ absent) : la phrase générale seule
  for (const n of [2, 3]) {
    await p.locator('.etapes-puces .puce', { hasText: new RegExp(`^${n}$`) }).click();
    assert.equal((await note.innerText()).trim(), 'Les pièces en gris sur l\'image ne se posent pas à cette étape.');
  }
});

// ---------- sans JavaScript (TRA-01) ----------
test('sans JavaScript : le message et les liens vers le guide et son PDF sont visibles', async (t) => {
  const p = await page(t, { javaScriptEnabled: false });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  // (les sélecteurs de texte de Playwright ne regardent pas dans <noscript> : on lit le texte affiché)
  assert.match(await p.locator('main').innerText(), /Le mode Souder a besoin de JavaScript/, 'message affiché');
  assert.equal(await p.locator('main a[href="/guide/msp1/"]').isVisible(), true);
  assert.equal(await p.locator('main a[href="/pdf/guide-msp1.pdf"]').isVisible(), true);
});

// ---------- Annuler, « Reçue », barre (SOU-05, SOU-09, SOU-19) ----------
test('« Annuler » : défait les poses une à une, revient à la bonne étape, ne touche pas aux cases', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  // étape 1 posée sauf son dernier lot (R39) : deux poses font passer à l'étape 2 puis la finissent
  const posees = d.etapes[0].lots.slice(0, -1).flatMap((l) => l.refs);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.equal(await p.locator('.annonce:visible').count(), 0, 'rien à annuler : pas de barre noire');
  await bouton(p).click(); // R39 : dernière de l'étape 1
  assert.equal(await etapeVisible(p), '2');
  await poser(p); // les huit condensateurs de l'étape 2
  assert.match(await barre(p), /^35\/86/);
  assert.equal(await etapeVisible(p), '3');
  // une case cochée n'entre pas dans l'historique : « Annuler » défait toujours la dernière pose
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  await p.locator('.case-controle input').first().check();
  await p.getByRole('button', { name: 'Annuler' }).click();
  assert.match(await barre(p), /^27\/86/, 'la pose des huit condensateurs est défaite');
  assert.equal(await etapeVisible(p), '2', 'retour à l’étape de la pose annulée');
  assert.equal((await lire(p)).controles['C1.0'], true, 'la case reste cochée');
  await p.getByRole('button', { name: 'Annuler' }).click();
  assert.match(await barre(p), /^26\/86 · prochaine : R39/);
  assert.equal(await etapeVisible(p), '1');
  assert.equal(await p.getByRole('button', { name: 'Annuler' }).isVisible(), false, 'historique vide');
  assert.deepEqual((await lire(p)).posees, posees);
});

test('cases des contrôles seules : aucune barre « Annuler » sans message', async (t) => {
  const p = await page(t);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
  const c = p.locator('.case-controle input');
  await c.nth(0).check();
  await c.nth(1).check();
  assert.equal(await p.locator('.annonce:visible').count(), 0);
  await c.nth(0).uncheck(); // une case se défait en la décochant
  assert.deepEqual(await lire(p).then((e) => [e.controles['C1.0'], e.controles['C1.1']]), [false, true]);
});

test('« Reçue » : la pièce revient dans son étape, la barre y mène, « Annuler » la remet en attente', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  // tout est posé sauf U1 (étape 6), pas encore reçue ; la page est ouverte sur une autre étape
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: refsDe(d).filter((r) => r !== 'U1'), pasRecues: ['U1'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  assert.match(await barre(p), /^85\/86 · reste « à reprendre »/);
  // la barre mène à la page « À reprendre » quand il ne reste que des pièces en attente
  await p.locator('.barre-prog').click();
  await p.locator('.reprendre li', { hasText: 'U1' }).getByRole('button', { name: 'Reçue' }).click();
  assert.match(await p.locator('.annonce').innerText(), /U1 : reçue, elle revient à l'étape 6/);
  assert.match(await barre(p), /^85\/86 · prochaine : U1/);
  await p.getByRole('button', { name: 'Annuler' }).click();
  assert.deepEqual((await lire(p)).pasRecues, ['U1'], '« Reçue » annulé');
  await p.locator('.reprendre li', { hasText: 'U1' }).getByRole('button', { name: 'Reçue' }).click();
  // la barre annonce « prochaine : U1 » : un appui dessus montre le lot U1
  await p.locator('.barre-prog').click();
  assert.equal(await etapeVisible(p), '6');
  assert.match(await p.locator('.lots .lot .lot-refs').first().innerText(), /^U1$/);
  await bouton(p).click();
  assert.match(await barre(p), /^86\/86 · tout est posé/);
});

test('pas de doublon dans « pas reçues » : Reçue, remise en attente au départ, puis Annuler', async (t) => {
  const p = await page(t);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { pasRecues: ['D11'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.getByRole('button', { name: /À reprendre/ }).click();
  await p.locator('.reprendre li', { hasText: 'D11' }).getByRole('button', { name: 'Reçue' }).click();
  await p.getByRole('button', { name: 'Départ (entrée, pièces pas reçues)' }).click();
  const bascule = p.locator('.ref-bascule', { hasText: /^D11$/ });
  await bascule.click();
  assert.deepEqual((await lire(p)).pasRecues, ['D11']);
  await p.getByRole('button', { name: 'Annuler' }).click();
  assert.deepEqual((await lire(p)).pasRecues, ['D11'], 'une seule fois');
  await bascule.click();
  assert.deepEqual((await lire(p)).pasRecues, [], 'un seul appui la remet dans la liste à poser');
});

// ---------- étape finie ou pièces à reprendre (SOU-08), dernière pièce (SOU-16) ----------
test('étape dont des pièces attendent dans « À reprendre » : pas « finie », pas de coche', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  const [e1, e2] = d.etapes.map((e) => e.lots.flatMap((l) => l.refs));
  // étape 1 : tout posé sauf R39 ; étape 2 : les huit condensateurs pas encore reçus
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: e1.filter((r) => r !== 'R39'), pasRecues: e2 }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  const puce = (n) => p.locator('.etapes-puces .puce', { hasText: new RegExp(`^${n}$`) });
  assert.deepEqual(await puce(2).evaluate((b) => [b.classList.contains('finie'), b.classList.contains('attente'), b.getAttribute('aria-label')]), [false, true, 'Étape 2, des pièces à reprendre']);
  assert.equal(await puce(1).getAttribute('aria-label'), 'Étape 1');
  await puce(2).click();
  assert.equal((await p.locator('.etape-reste:visible').innerText()).trim(), 'Plus rien à poser ici : 8 pièces dans « À reprendre ».');
  assert.match(await p.locator('.fin-etape').innerText(), /Plus rien à poser ici : 8 pièces dans « À reprendre »\./);
  // étape 1 vraiment finie après R39 : coche (le message d'Olu « Étape finie » est essayé dans habillage.test.mjs)
  await puce(1).click();
  await bouton(p).click();
  assert.deepEqual(await puce(1).evaluate((b) => [b.classList.contains('finie'), b.classList.contains('attente'), b.getAttribute('aria-label')]), [true, false, 'Étape 1, finie']);
  assert.equal(await etapeVisible(p), '3', 'l’étape 2, sans rien à poser, est sautée');
  await p.waitForFunction(() => scrollY === 0); // la page remonte en douceur : on attend qu'elle soit en place
  await puce(1).click();
  await p.locator('.etape-reste:visible', { hasText: 'Étape finie.' }).waitFor();
});

test('dernier lot d’une étape où une pièce attend : le message le dit, Olu ne dit pas « Étape finie »', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  const e1 = d.etapes[0].lots.flatMap((l) => l.refs);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: e1.filter((r) => !['R39', 'R57'].includes(r)), pasRecues: ['R57'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await bouton(p).click(); // R39
  assert.equal(await etapeVisible(p), '2');
  assert.match(await p.locator('.annonce').innerText(), /R39 : posée\. Étape 1 : 1 pièce dans « À reprendre »/);
  assert.equal(await p.locator('.olu-fin').count(), 0);
});

test('après la dernière pièce : pas de « Et hop, la suivante ! »', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  const toutes = refsDe(d);
  const derniers = d.etapes.at(-1).lots.at(-1).refs; // dernier lot : hors alimentation
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: toutes.filter((r) => !derniers.includes(r)) }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.evaluate(() => {
    window.__bulles = 0;
    new MutationObserver(() => { if (document.querySelector('.olu-bulle')) window.__bulles++; }).observe(document.body, { childList: true, subtree: true });
  });
  await bouton(p).click();
  assert.match(await barre(p), /^86\/86 · tout est posé/);
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => window.__bulles), 0, 'aucune petite bulle');
  assert.match(await p.locator('.fin-etape').innerText(), /Toutes les pièces reçues sont posées/);
});

// ---------- état incomplet ou abîmé (SOU-06) ----------
for (const [nom, abime] of [
  ['posees: null', { posees: null }],
  ['controles: null', { controles: null }],
  ['pasRecues en texte, posees absent', { posees: undefined, pasRecues: 'R1' }],
  ['controles en tableau, entree en nombre', { controles: [true], entree: 3 }],
]) {
  test(`état abîmé dans le stockage (${nom}) : la page s'ouvre et marche`, async (t) => {
    const p = await page(t);
    await semer(p, { [cle('msp1', 7)]: { ...etatCarte('msp1', 7), ...abime } });
    await p.goto(`${base}/souder/msp1/?carte=7`);
    await p.locator('.barre-prog').waitFor();
    assert.match(await barre(p), /^0\/86 · prochaine : /);
    await bouton(p).click();
    assert.match(await barre(p), /^1\/86/);
    await p.getByRole('button', { name: 'Contrôles', exact: true }).click();
    await p.locator('.case-controle input').first().check();
    const e = await lire(p);
    assert.equal(e.posees.length, 1);
    assert.deepEqual(e.pasRecues, []);
    assert.equal(e.controles['C1.0'], true);
  });
}

test('état incomplet reçu d’ailleurs (avancement:maj, autre onglet) : remis en forme, la page ne casse pas', async (t) => {
  const p = await page(t);
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: ['D5'], maj: '2020-01-01T00:00:00.000Z' }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^1\/86/);
  // état plus récent, sans listes ni cases (serveur ou ancien onglet)
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('avancement:maj', { detail: { profil: 'msp1', carte: 7, depart: true, maj: '2999-01-01T00:00:00.000Z' } })));
  await p.waitForFunction(() => /^0\/86/.test(document.querySelector('.barre-prog').innerText));
  await bouton(p).click();
  assert.match(await barre(p), /^1\/86/);
  // autre profil, autre carte, état plus ancien ou illisible : ignorés
  await p.evaluate(() => {
    for (const detail of [null, 'texte', { profil: 'n3pp', carte: '7', posees: ['D5', 'D11'], maj: '2999-02-01T00:00:00.000Z' }, { profil: 'msp1', carte: '8', posees: ['D5', 'D11'], maj: '2999-02-01T00:00:00.000Z' }, { profil: 'msp1', carte: '7', posees: [], maj: '2000-01-01T00:00:00.000Z' }]) {
      window.dispatchEvent(new CustomEvent('avancement:maj', { detail }));
    }
  });
  await p.waitForTimeout(100);
  assert.match(await barre(p), /^1\/86/, 'rien n’a changé');
});

test('compteur borné : références inconnues ou en double ne comptent pas, jamais plus que le total', async (t) => {
  const p = await page(t);
  const d = donnees('msp1');
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: ['D5', 'D5', 'ZZ9', 'R999', 'D11'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^2\/86/, 'deux pièces réellement posées');
  await semer(p, { [cle('msp1', 7)]: etatCarte('msp1', 7, { posees: [...refsDe(d), 'ZZ9', 'R999'] }) });
  await p.goto(`${base}/souder/msp1/?carte=7`);
  await p.locator('.barre-prog').waitFor();
  assert.match(await barre(p), /^86\/86 · tout est posé/);
  assert.equal(await p.locator('.jauge i').evaluate((i) => i.style.width), '100%');
});

test('« Reprendre » : une entrée illisible du stockage ne masque pas les autres cartes', async (t) => {
  const p = await page(t);
  // des entrées illisibles avant et après la bonne, quel que soit l'ordre dans lequel le navigateur les rend
  const illisibles = Object.fromEntries(['0', 'aaa', 'f', 'msp1', 'n3pa', 'n3pq', 'zzz'].map((x, i) => [cle(x, i), i % 2 ? '{illisible' : '[1, 2']));
  await semer(p, { ...illisibles, [cle('msp1', 3)]: 'null', [cle('n3pp', 4)]: etatCarte('n3pp', 4, { posees: ['D5'] }), 'buildiot:v1:sans-numero': '{}' });
  await p.goto(`${base}/souder/`);
  const tuiles = p.locator('[x-data] .tuile');
  await tuiles.first().waitFor();
  assert.equal(await tuiles.count(), 1);
  assert.match(await tuiles.first().getAttribute('href'), /^\/souder\/n3pp\/\?carte=4$/);
});

// ---------- Avancement.bilan : fonction pure, sans navigateur (SOU-12) ----------
test('Avancement.bilan : compteur, prochaine pièce, pièces d’alimentation selon l’entrée, verrou', () => {
  const rien = { addEventListener() {} };
  const ctx = { window: { ...rien }, document: { ...rien }, localStorage: {}, CustomEvent: class {}, console };
  vm.runInNewContext(readFileSync(join(SITE, 'js', 'avancement.js'), 'utf8'), ctx);
  const { bilan, normaliser } = ctx.window.Avancement;
  const d = donnees('n3pp');
  const toutes = refsDe(d);
  const cases = Object.fromEntries(d.controles.filter((c) => !c.sousTension).flatMap((c) => c.cases.map((_, i) => [`${c.id}.${i}`, true])));
  const sans = (t, ...r) => t.filter((x) => !r.includes(x));

  let b = bilan(d, etatCarte('n3pp', 1));
  assert.deepEqual([b.fait, b.total, b.prochaine, b.verrouOuvert], [0, d.quantite, toutes[0], false]);
  assert.ok(b.alimRefs.includes('J1') && b.alimRefs.includes('J2'), 'sans réponse : J1 et J2 comptent');
  assert.deepEqual([...b.controlesAFaire], ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);

  // état vide ou incomplet : même résultat, sans erreur
  for (const e of [null, undefined, {}, { posees: null, controles: null }]) assert.equal(bilan(d, e).fait, 0);

  // entrée : j2 ne demande que J2, j1 que J1, « je ne sais pas » ou une réponse inconnue les deux
  assert.deepEqual(['J1', 'J2'].map((r) => bilan(d, { entree: 'j2' }).alimRefs.includes(r)), [false, true]);
  assert.deepEqual(['J1', 'J2'].map((r) => bilan(d, { entree: 'j1' }).alimRefs.includes(r)), [true, false]);
  for (const entree of ['inconnu', 'nimporte', null]) assert.deepEqual(['J1', 'J2'].map((r) => bilan(d, { entree }).alimRefs.includes(r)), [true, true]);

  // références inconnues ou en double : pas comptées
  b = bilan(d, { posees: ['D5', 'D5', 'ZZ9', 'D11'] });
  assert.equal(b.fait, 2);
  assert.equal(bilan(d, { posees: [...toutes, 'ZZ9', 'R999'] }).fait, d.quantite);

  // prochaine : saute les pièces posées et les pièces pas reçues
  assert.equal(bilan(d, { posees: [toutes[0]], pasRecues: [toutes[1]] }).prochaine, toutes[2]);
  assert.equal(bilan(d, { posees: toutes }).prochaine, null);

  // verrou : toutes les pièces d'alimentation posées et C1 à C7 cochés
  b = bilan(d, { entree: 'j2', posees: toutes, controles: cases });
  assert.deepEqual([b.verrouOuvert, b.alimManquantes.length, b.controlesAFaire.length], [true, 0, 0]);
  // J1 absent avec l'entrée j2 : le verrou reste ouvert ; avec j1 ou sans réponse, il se ferme
  assert.equal(bilan(d, { entree: 'j2', posees: sans(toutes, 'J1'), controles: cases }).verrouOuvert, true);
  b = bilan(d, { entree: 'j1', posees: sans(toutes, 'J1'), controles: cases });
  assert.deepEqual([b.verrouOuvert, [...b.alimManquantes]], [false, ['J1']]);
  assert.equal(bilan(d, { posees: sans(toutes, 'J1'), controles: cases }).verrouOuvert, false);
  // une pièce d'alimentation pas reçue bloque, une pièce ordinaire non
  b = bilan(d, { entree: 'j2', posees: sans(toutes, 'U1'), pasRecues: ['U1'], controles: cases });
  assert.deepEqual([b.verrouOuvert, [...b.alimManquantes], b.prochaine], [false, ['U1'], null]);
  const ordinaire = toutes.find((r) => !bilan(d, {}).alimRefs.includes(r));
  assert.equal(bilan(d, { entree: 'j2', posees: sans(toutes, ordinaire), controles: cases }).verrouOuvert, true);
  // une case de C1 à C7 manquante bloque ; les cases de C8 et C9 ne comptent pas
  b = bilan(d, { entree: 'j2', posees: toutes, controles: { ...cases, 'C3.0': false } });
  assert.deepEqual([b.verrouOuvert, [...b.controlesAFaire]], [false, ['C3']]);
  // un point non décidé qui bloque la mise sous tension ferme le verrou
  const avecPoint = { ...d, points: [...d.points, { id: 'essai', statut: 'a-trancher', refs: [], question: 'Essai', bloque_mise_sous_tension: true }] };
  b = bilan(avecPoint, { entree: 'j2', posees: toutes, controles: cases });
  assert.deepEqual([b.verrouOuvert, b.pointsBloquants.map((x) => x.id)], [false, ['essai']]);

  // normaliser : listes sans doublon, « pas reçues » privées de ce qui est posé, rien d'inventé
  const n = normaliser({ profil: 'n3pp', carte: 7, posees: ['D5', 'D5', 4, null], pasRecues: ['D5', 'R1', 'R1'], controles: { 'C1.0': 1, 'C1.1': 0 }, autre: 'gardé' });
  assert.deepEqual(JSON.parse(JSON.stringify(n)), { profil: 'n3pp', carte: '7', posees: ['D5'], pasRecues: ['R1'], controles: { 'C1.0': true, 'C1.1': false }, autre: 'gardé', v: 1, depart: false, entree: null, maj: '1970-01-01T00:00:00.000Z' });
  for (const x of [null, 'texte', 12, [], {}, { profil: 'n3pp' }, { carte: 7 }]) assert.equal(normaliser(x), null);
  assert.equal(normaliser({}, 'msp1', 7).carte, '7');
});
