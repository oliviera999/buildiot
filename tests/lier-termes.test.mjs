// Liens automatiques du glossaire (lib/glossaire.mjs) : tests sans navigateur, sur les vraies données de data/glossaire/.
// Lancer : node --test tests/lier-termes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lierTermes, lienGlossaire, lireGlossaire } from '../lib/glossaire.mjs';

const lien = (id, texte) => `<a class="gl" href="/glossaire/#${id}" data-gl="${id}">${texte}</a>`;
const liens = (html) => [...html.matchAll(/<a class="gl"[^>]*data-gl="([^"]+)">([^<]*)<\/a>/g)].map((m) => `${m[1]}:${m[2]}`);

test('lienGlossaire : le balisage attendu par glossaire.js et par les contrôles', () => {
  assert.equal(lienGlossaire('cavalier', 'cavaliers'), lien('cavalier', 'cavaliers'));
});

test('un mot déclaré est lié, le texte ne change pas', () => {
  const html = '<p>Pose le cavalier sur JP22.</p>';
  const r = lierTermes(html);
  assert.ok(r.includes(lien('cavalier', 'cavalier')), r);
  assert.equal(r.replace(/<a class="gl"[^>]*>|<\/a>/g, ''), html, 'seule une balise <a> entoure le mot');
});

test('chaque occurrence est liée ; un mot plus long n’est pas coupé', () => {
  assert.deepEqual(liens(lierTermes('<p>Un relais, puis deux modules relais.</p>')), ['module-relais:relais', 'module-relais:modules relais']);
  assert.deepEqual(liens(lierTermes('<p>Un relaisement, un antirelais, un relais_x, un sous-relais.</p>')), []);
});

test('casse : la forme déclarée ou sa première lettre en majuscule, rien d’autre', () => {
  assert.deepEqual(liens(lierTermes('<p>Commande du moteur.</p>')), ['commande:Commande']);
  assert.deepEqual(liens(lierTermes('<p>La commande arrive.</p>')), ['commande:commande']);
  assert.deepEqual(liens(lierTermes('<p>Voir COMMANDE.md et ALIMENTATION.md.</p>')), [], 'un nom de fichier en capitales n’est pas lié');
  assert.deepEqual(liens(lierTermes('<p>Le cavalier AUTO est posé.</p>')), ['cavalier:cavalier', 'auto:AUTO'], 'une forme déclarée en capitales reste liée');
  assert.deepEqual(liens(lierTermes('<p>Auto ou auto : un autre mot.</p>')), []);
  assert.deepEqual(liens(lierTermes('<p>Étain fin.</p>')).length, liens(lierTermes('<p>étain fin.</p>')).length, 'majuscule accentuée en tête de phrase');
});

test('apostrophe typographique et espace insécable : même mot', () => {
  assert.deepEqual(liens(lierTermes('<p>Un pont d’étain.</p>')), ['pont-d-etain:pont d’étain']);
  assert.deepEqual(liens(lierTermes("<p>Un pont d'étain.</p>")), ["pont-d-etain:pont d'étain"]);
  assert.deepEqual(liens(lierTermes('<p>Le bus&nbsp;12&nbsp;V.</p>')), ['bus-12v:bus&nbsp;12&nbsp;V']);
  assert.deepEqual(liens(lierTermes('<p>Le bus\u00a012\u00a0V.</p>')), ['bus-12v:bus\u00a012\u00a0V']);
});

test('la forme la plus longue gagne', () => {
  assert.deepEqual(liens(lierTermes('<p>Le module relais.</p>')), ['module-relais:module relais']);
  assert.deepEqual(liens(lierTermes('<p>Un panneau solaire.</p>')), ['panneau-solaire:panneau solaire']);
});

test('pas de lien dans un lien, un titre, un code, un bouton, un libellé de formulaire', () => {
  for (const b of ['a', 'code', 'mark', 'button', 'h1', 'h2', 'h3', 'h4', 'summary', 'th', 'figcaption', 'pre', 'textarea', 'label', 'legend', 'option', 'script', 'style']) {
    const html = `<div><${b}>un cavalier</${b}> fin</div>`;
    assert.equal(lierTermes(html), html, `<${b}>`);
  }
  const choix = '<select><option value="a">un cavalier</option></select>';
  assert.equal(lierTermes(choix), choix);
  const radio = '<label class="option"><input type="radio" name="x"> Sur le jack J2 <b>et le bornier</b></label>';
  assert.equal(lierTermes(radio), radio, 'tout le libellé, balises internes comprises');
  assert.deepEqual(liens(lierTermes('<label>un cavalier</label><p>un cavalier</p>')), ['cavalier:cavalier'], 'le texte qui suit est lié');
});

test('pas de lien dans les éléments de classe preuve, a-venir, case, olu-nom, pastille', () => {
  for (const c of ['preuve', 'a-venir', 'a-venir-t', 'case', 'olu-nom', 'pastille', 'pastille lot-alim', 'bloc a-venir']) {
    const html = `<p><span class="${c}">un cavalier</span></p>`;
    assert.equal(lierTermes(html), html, c);
  }
});

test('classes : seul l’attribut class compte, et le mot entier', () => {
  assert.deepEqual(liens(lierTermes('<p class="case-a-cocher">un cavalier</p>')), ['cavalier:cavalier']);
  assert.deepEqual(liens(lierTermes('<p id="case" title="preuve" data-x="pastille">un cavalier</p>')), ['cavalier:cavalier']);
  assert.deepEqual(liens(lierTermes('<p :class="{ pastille: vrai }">un cavalier</p>')), ['cavalier:cavalier']);
});

test('un attribut n’est jamais modifié, même avec un « > » dans sa valeur', () => {
  for (const html of [
    '<p x-text="n > 1 ? \'cavaliers\' : \'cavalier\'"></p>',
    '<article :class="{ alim: refs.some(r => estAlim(r)), relais: true }"></article>',
    "<p x-show='n > 1 && cavalier'></p>",
    '<img alt="un cavalier > un pont" src="x.png">',
  ]) assert.equal(lierTermes(html), html, html);
  const r = lierTermes('<p x-show="a > b" title="le cavalier">un cavalier</p>');
  assert.equal(r, `<p x-show="a > b" title="le cavalier">un ${lien('cavalier', 'cavalier')}</p>`);
});

test('un commentaire n’est pas lié, même avec un « > » dedans', () => {
  const html = '<!-- si a > b, le cavalier saute --><p>fin</p>';
  assert.equal(lierTermes(html), html);
});

test('un « < » du texte ne casse rien', () => {
  const r = lierTermes('<p>Si la tension est < 3 V, pose le cavalier.</p>');
  assert.deepEqual(liens(r), ['tension:tension', 'cavalier:cavalier']);
});

test('balises vides et balises auto-fermées : la suite reste liée', () => {
  assert.deepEqual(liens(lierTermes('<p>un<br>relais<img src="a.png"> et <wbr>un relais <track src="x"> <path d="M0 0"/> puis un relais</p>')).length, 3);
});

test('une_fois : un terme très fréquent n’est lié qu’à sa première occurrence du texte', () => {
  const { entrees } = lireGlossaire();
  const e = entrees.find((x) => x.une_fois && x.lier.length && /^[a-zé]+$/.test(x.lier[0]));
  assert.ok(e, 'il existe un terme « une_fois »');
  const f = e.lier[0];
  const r = lierTermes(`<p>Mot ${f}, puis ${f}, puis ${f}.</p>`);
  assert.equal(liens(r).filter((l) => l.startsWith(`${e.id}:`)).length, 1, `${e.id} lié une seule fois`);
  // Un lien déjà posé compte : un second passage (la page entière après ses sections) n’ajoute rien.
  assert.equal(lierTermes(r), r);
});

test('un second passage ne pose pas de lien dans un lien', () => {
  const r = lierTermes('<p>Un cavalier et un module relais.</p>');
  assert.equal(lierTermes(r), r);
});

test('sauf : les contextes déclarés ne sont pas liés (homonymes)', () => {
  const ids = (html) => liens(lierTermes(html)).map((l) => l.split(':')[0]);
  assert.ok(!ids('<p>K1 pompe aquarium, K2 pompe réservoir, K3 chauffage.</p>').includes('reservoir'), 'réservoir d’eau');
  assert.ok(ids('<p>C1 est un réservoir : plus sa capacité est grande…</p>').includes('reservoir'), 'réservoir d’électricité');
  assert.ok(!ids('<p>Avec R54, c’est un choix courant pour filtrer.</p>').includes('courant'), 'adjectif');
  assert.ok(ids('<p>Le courant qui traverse la LED.</p>').includes('courant'));
  assert.ok(!ids('<p>La LED a un sens. Contrôle chaque sens avant de souder.</p>').includes('controles'), 'verbe');
  assert.ok(ids('<p>Passe aux contrôles. Contrôle C1 : à l’œil.</p>').includes('controles'));
  // Le contexte est reconnu même si une balise le coupe (un autre mot déjà lié, du gras).
  assert.ok(!ids('<p>la <b>pompe</b> du réservoir</p>').includes('reservoir'));
});

test('contrôle des données : valeurs qui ne sont pas du texte, forme finie par une ponctuation, sauf sans forme', () => {
  const d = mkdtempSync(join(tmpdir(), 'glossaire-'));
  try {
    writeFileSync(join(d, 'projet.yml'), [
      '- id: essai',
      '  terme: essai',
      '  aussi: [5,2 V, 104]',
      '  lier: ["essai,", "essais"]',
      '  sauf: ["tout autre chose"]',
      '  prio: 3',
      '  court: "Un essai."',
      '  source: "connaissance générale"',
      '',
    ].join('\n'));
    const { problemes } = lireGlossaire(d);
    assert.ok(problemes.some((p) => /aussi/.test(p) && /guillemets/.test(p)), problemes.join(' | '));
    assert.ok(problemes.some((p) => /« essai, »/.test(p) && /ponctuation/.test(p)), problemes.join(' | '));
    assert.ok(problemes.some((p) => /sauf/.test(p) && /tout autre chose/.test(p)), problemes.join(' | '));
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

test('les données du dépôt sont sans problème', () => {
  assert.deepEqual(lireGlossaire().problemes, []);
});

// ---------- Contrôle des pages construites (scripts/controles/glossaire.mjs) ----------

test('contrôle : un lien dans une option, un libellé, un bouton, une pastille ou un attribut est repéré', async () => {
  const { liensDePage, liensDuJson } = await import('../scripts/controles/glossaire.mjs');
  const a = lien('cavalier', 'cavalier');
  const ou = (html) => liensDePage(html).liens.map((l) => l.ou);
  assert.deepEqual(ou(`<p>un ${a}</p>`), [''], 'bien placé');
  assert.deepEqual(ou(`<select><option value="x">un ${a}</option></select>`), ['<option>']);
  assert.deepEqual(ou(`<label class="option"><input type="radio"> un <b>${a}</b></label><p>${a}</p>`), ['<label>', '']);
  assert.deepEqual(ou(`<fieldset><legend>${a}</legend></fieldset>`), ['<legend>']);
  assert.deepEqual(ou(`<button>${a}</button><details><summary>${a}</summary>${a}</details>`), ['<button>', '<summary>', '']);
  assert.deepEqual(ou(`<p><span class="pastille lot-alim">${a}</span> ${a}</p>`), ['une pastille', '']);
  assert.deepEqual(ou(`<script>var x = "<label>";</script><p x-show="a > b">${a}</p>`), [''], 'le contenu d’un script est ignoré');
  const l = liensDePage(`<p>${a}</p>`).liens[0];
  assert.deepEqual([l.id, l.href, l.texte], ['cavalier', '/glossaire/#cavalier', 'cavalier']);
  // Un attribut cassé par un lien (ce que l’ancien découpage produisait après un « > »).
  assert.equal(liensDePage(`<p x-text="n > 1 ? '${lien('cavalier', 'cavaliers')}' : 'cavalier'"></p>`).attributs, 1);
  assert.equal(liensDePage(`<p title="&lt;a class=&quot;gl&quot; href=&quot;/glossaire/#cavalier&quot;&gt;">x</p>`).attributs, 1);
  // JSON embarqué de Souder et d’Explorer.
  const json = JSON.stringify({ r: `A1 est la place du ${lien('devkit', 'DevKit')} : un « ${lien('module', 'module')} ».` }).replace(/</g, '\\u003c');
  const j = liensDuJson(`<script>window.D = ${json};</script>`);
  assert.equal(j.attendus, 2);
  assert.deepEqual(j.liens.map((x) => `${x.id} ${x.href} ${x.texte}`), ['devkit /glossaire/#devkit DevKit', 'module /glossaire/#module module']);
});
