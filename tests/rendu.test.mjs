// Rendu des textes (lib/rendu.mjs), sans navigateur : échappement, marques entre crochets,
// cas limites (marques imbriquées, paragraphe vidé, [IMAGE …] dans une phrase), espaces insécables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rendre, rendreBrut, rendreLigne, rendreLigneBrut, marquer } from '../lib/rendu.mjs';

const INS = '\u00a0'; // espace insécable
const bloc = (t, profil = null) => rendreBrut(t, profil).trim();

/** Les balises d'un HTML sont-elles bien emboîtées ? (balises sans fermeture ignorées) */
function bienEmboite(html) {
  const pile = [];
  for (const [, fermante, nom] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*>/g)) {
    if (['img', 'br', 'hr', 'input'].includes(nom)) continue;
    if (!fermante) pile.push(nom);
    else if (pile.pop() !== nom) return false;
  }
  return pile.length === 0;
}

test('le HTML écrit dans un texte est échappé, jamais exécuté', () => {
  assert.equal(bloc('Si U < 3 V et I > 2 A & plus <script>alert(1)</script> <b>gras</b>'), '<p>Si U &lt; 3 V et I &gt; 2 A &amp; plus &lt;script&gt;alert(1)&lt;/script&gt; &lt;b&gt;gras&lt;/b&gt;</p>');
  assert.equal(rendreLigneBrut('a <br> b'), 'a &lt;br&gt; b');
  assert.doesNotMatch(bloc(':::olu "><img\nTexte.\n:::'), /<img/);
});

test('étiquettes de preuve et points « à vérifier » : toujours visibles', () => {
  assert.equal(
    bloc('A 5 V [mesuré], B [simulé, rev 0.2], C [estimé], D [calculé]'),
    '<p>A 5 V <span class="preuve">mesuré</span>, B <span class="preuve">simulé, rev 0.2</span>, C <span class="preuve">estimé</span>, D <span class="preuve">calculé</span></p>',
  );
  assert.equal(
    bloc('E [à vérifier sur la carte] F [À VÉRIFIER avec X] G [ATTENTION à vérifier] H [À CONFIRMER]'),
    '<p>E <mark class="a-verifier">à vérifier sur la carte</mark> F <mark class="a-verifier">À VÉRIFIER avec X</mark> G <mark class="a-verifier">ATTENTION à vérifier</mark> H <mark class="a-verifier">À CONFIRMER</mark></p>',
  );
  assert.equal(rendreLigneBrut('Une diode [à vérifier]'), 'Une diode <mark class="a-verifier">à vérifier</mark>');
});

test('[RELIRE …] disparaît en entier, complément compris, sans laisser de paragraphe vide', () => {
  assert.equal(bloc('Avant. [RELIRE OLIV] Après. [RELIRE — corrigé par relecture]'), '<p>Avant. Après.</p>');
  assert.equal(bloc('Total : 24 résistances. [RELIRE OLIV : pour les rôles]'), `<p>Total${INS}: 24 résistances.</p>`);
  assert.equal(bloc('Un.\n\n[RELIRE OLIV]\n\nDeux.'), '<p>Un.</p>\n<p>Deux.</p>');
  assert.equal(bloc('Un.\n\n[RELIRE POLARITÉ — OPUS] [RELIRE OLIV]\n\nDeux.'), '<p>Un.</p>\n<p>Deux.</p>');
  assert.equal(bloc('- ☐ Un\n- ☐ Deux [RELIRE OLIV]'), '<ul>\n<li class="a-cocher"><span class="case" aria-hidden="true"></span>Un</li>\n<li class="a-cocher"><span class="case" aria-hidden="true"></span>Deux</li>\n</ul>');
  assert.equal(rendreLigneBrut('**gras** [RELIRE X] fin'), '<strong>gras</strong> fin');
});

test('[IMAGE …] : grand cadre seule dans son paragraphe, étiquette au milieu d\'une phrase', () => {
  assert.equal(bloc('[IMAGE étape 0 : vue]'), `<figure class="a-venir bloc"><span class="a-venir-t">Image à venir</span> étape 0${INS}: vue</figure>`);
  assert.equal(bloc('[IMAGE étape 0 : vue] [RELIRE OLIV]'), `<figure class="a-venir bloc"><span class="a-venir-t">Image à venir</span> étape 0${INS}: vue</figure>`);
  assert.equal(bloc('Regarde [IMAGE la carte vue de dessus] avant de souder.'), '<p>Regarde <span class="a-venir"><span class="a-venir-t">Image à venir</span> la carte vue de dessus</span> avant de souder.</p>');
  assert.doesNotMatch(bloc('Regarde [IMAGE la carte] puis [PHOTO D5] et [À COMPLÉTER : outils].'), /[[\]]/, 'aucun crochet ne reste');
});

test('[PHOTO …] et [À COMPLÉTER …] : emplacement « à venir »', () => {
  assert.equal(bloc('[PHOTO D5 sur la carte]'), '<p><span class="a-venir"><span class="a-venir-t">Photo à venir</span> D5 sur la carte</span></p>');
  assert.equal(bloc('[À COMPLÉTER : outils réels]'), '<p><span class="a-venir"><span class="a-venir-t">À compléter</span> outils réels</span></p>');
});

test('marques imbriquées : balises bien emboîtées, rien ne reste entre crochets', () => {
  const h = bloc('x [à vérifier [mesuré] encore] y');
  assert.equal(h, '<p>x <mark class="a-verifier">à vérifier <span class="preuve">mesuré</span> encore</mark> y</p>');
  for (const t of ['x [à vérifier : à garder ou à fusionner avec [simulé] ?] y', '[PHOTO de [IMAGE x]]', 'a [RELIRE [à vérifier] z] b', '[À COMPLÉTER : [PHOTO x] et [estimé]]']) {
    const r = bloc(t);
    assert.ok(bienEmboite(r), `balises mal emboîtées pour « ${t} » : ${r}`);
    assert.doesNotMatch(r, /[[\]]/, `crochet resté pour « ${t} » : ${r}`);
  }
  assert.equal(bloc('a [RELIRE [à vérifier] z] b'), '<p>a b</p>', 'une marque de relecture emporte ce qu\'elle contient');
});

test('repères dans un tableau, une case, un lien', () => {
  const t = bloc('| A | B |\n|---|---|\n| 5 V [mesuré] | [à vérifier] ☐ |\n| a \\| b | [PHOTO x] |');
  assert.match(t, /^<div class="tableau"><table>/);
  assert.match(t, /<td>5 V <span class="preuve">mesuré<\/span><\/td>/);
  assert.match(t, /<td><mark class="a-verifier">à vérifier<\/mark> <span class="case" aria-hidden="true"><\/span><\/td>/);
  assert.match(t, /<td>a \| b<\/td>/);
  assert.equal(bloc('Voir [le guide [simulé]](/guide/commun/)'), '<p>Voir <a href="/guide/commun/">le guide <span class="preuve">simulé</span></a></p>');
  assert.equal(bloc('☐ hors liste ☐ deux'), '<p><span class="case" aria-hidden="true"></span>hors liste <span class="case" aria-hidden="true"></span>deux</p>');
});

test('la casse des étiquettes compte (les écarts sont arrêtés par verifier, pas corrigés en silence)', () => {
  assert.equal(bloc('[Mesuré] [A VERIFIER] [À vérifier]'), '<p>[Mesuré] [A VERIFIER] [À vérifier]</p>');
});

test('espace insécable avant « : ; ? ! » » et après « « », dans le texte seulement', () => {
  assert.equal(bloc('Rôle : limiter ; vrai ? oui ! « non »'), `<p>Rôle${INS}: limiter${INS}; vrai${INS}? oui${INS}! «${INS}non${INS}»</p>`);
  assert.equal(rendreLigneBrut('**Rôle** : texte'), `<strong>Rôle</strong>${INS}: texte`);
  // ni dans une adresse, ni dans un attribut, ni dans du code
  assert.equal(bloc('[voir](/a?b=1 "titre : x") et `a ? b : c`'), '<p><a href="/a?b=1" title="titre : x">voir</a> et <code>a ? b : c</code></p>');
  assert.equal(marquer('<img alt="Étape 1 : vue ?">'), '<img alt="Étape 1 : vue ?">');
  // déjà insécable ou sans espace : rien ne change
  assert.equal(bloc(`12:30, fin${INS}: ok`), `<p>12:30, fin${INS}: ok</p>`);
});

test('encadré d\'Olu et image d\'étape', () => {
  const olu = bloc(':::olu grave\nConsigne : attention.\n:::');
  assert.match(olu, /^<aside class="olu"><img class="olu-portrait" src="\/img\/olu\/grave\.png" alt="Olu grave" width="96" height="119" loading="lazy">/);
  assert.match(olu, new RegExp(`<p>Consigne${INS}: attention\\.</p>\\n</div></aside>$`));
  assert.equal(bloc(':::olu\nTexte.\n:::'), '<p>:::olu\nTexte.\n:::</p>', 'sans portrait : pas d\'encadré');
  const img = bloc('![Étape 1 "x" <y>](etape-1-resistances-diodes.png)', 'msp1');
  assert.match(img, /<a class="image-etape" href="\/img\/msp1\/etape-1-resistances-diodes-1600\.webp">/);
  assert.match(img, /srcset="\/img\/msp1\/etape-1-resistances-diodes-800\.webp 800w, \/img\/msp1\/etape-1-resistances-diodes-1600\.webp 1600w"/);
  assert.match(img, /alt="Étape 1 &quot;x&quot; &lt;y&gt;" loading="lazy" width="1600" height="\d+"/);
});

test('liens de glossaire : posés par rendre() et rendreLigne(), jamais par les variantes « brut »', () => {
  const h = rendre('La diode a une cathode.', null);
  assert.match(h, /<a class="gl" href="\/glossaire\/#[a-z0-9-]+" data-gl="[a-z0-9-]+">cathode<\/a>/);
  assert.match(rendreLigne('La cathode est côté bague.'), /<a class="gl"[^>]*>cathode<\/a>/);
  assert.doesNotMatch(rendreBrut('La diode a une cathode.', null), /class="gl"/);
  assert.doesNotMatch(rendreLigneBrut('La cathode est côté bague.'), /class="gl"/);
  // un lien de glossaire n'ajoute ni ne retire un mot
  const sansBalise = (x) => x.replace(/<[^>]+>/g, '');
  const t = 'Ne branche jamais la source avant les contrôles : la diode D5 a un sens.';
  assert.equal(sansBalise(rendre(t, null)), sansBalise(rendreBrut(t, null)));
});

test('texte vide ou absent : rien, sans erreur', () => {
  assert.equal(rendre(null), '');
  assert.equal(rendre(''), '');
  assert.equal(rendreLigne(undefined), '');
});
