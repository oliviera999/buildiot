// Contrôles du chantier « habillage atelier n³ » (lancés par scripts/verifier.mjs).
//  1. le décor d'écran (angles, papier ligné, rubans…) est dans @media screen : le PDF ne le voit pas ;
//  2. aucune image d'Olu de plus de 100 Ko, et la pose « montre » existe ;
//  3. l'accueil garde son titre exact, et « Explorer » n'a jamais de lien mort ;
//  4. les polices viennent du site (aucune adresse externe dans les feuilles de style).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** Découpe un CSS en règles « à plat » avec leur contexte @media (analyse par profondeur d'accolades). */
function regles(css) {
  const out = [];
  // sans commentaires ni chaînes (une accolade dans un « content: '{' » fausserait le compte)
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'|"[^"\n]*"/g, "''");
  const pile = [];
  let tampon = '';
  for (const c of sansCommentaires) {
    if (c === '{') {
      const entete = tampon.trim();
      pile.push(entete);
      tampon = '';
    } else if (c === '}') {
      const entete = pile.pop();
      if (tampon.trim()) out.push({ selecteur: entete, corps: tampon.trim(), contexte: pile.filter((x) => x.startsWith('@media')).join(' and ') });
      tampon = '';
    } else tampon += c;
  }
  return out;
}

export default function ({ RACINE, SITE, err, info }) {
  // ---- 1. décor d'écran seulement ----
  const DECOR = /rotate\(|repeating-linear-gradient|rotate:|--ruban/;
  const PSEUDO_DECOR = /^(body|\.image-etape|\.photo|\.couverture[\w-]*)\s*::(before|after)/; // marge rouge, ruban…
  let nbEcran = 0;
  // Le PDF est fait avec la page du guide : elle ne charge que site.css et imprimer.css. souder.css n'est
  // chargée que par les pages du mode Souder (contrôlé plus bas) : le décor y est libre.
  for (const f of ['site.css']) {
    const css = readFileSync(join(RACINE, 'src', 'assets', 'css', f), 'utf8');
    for (const r of regles(css)) {
      if (r.selecteur.startsWith('@keyframes') || r.selecteur.startsWith('@font-face')) continue;
      if (!DECOR.test(r.corps) && !PSEUDO_DECOR.test(r.selecteur)) continue;
      const surEcran = /\bscreen\b/.test(r.contexte);
      const surMouvement = /prefers-reduced-motion/.test(r.contexte); // règles qui annulent l'angle
      const annule = /transform:\s*none/.test(r.corps);
      if (!surEcran && !(surMouvement && annule)) {
        err(`habillage : ${f} : « ${r.selecteur} » applique un décor (angle, papier ligné) hors de @media screen : il apparaîtrait dans le PDF`);
      } else nbEcran++;
    }
  }
  info(`habillage : ${nbEcran} règle(s) de décor, toutes limitées à l'écran`);

  for (const g of ['commun', 'msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v']) {
    const page = join(SITE, 'guide', g, 'index.html');
    if (existsSync(page) && readFileSync(page, 'utf8').includes('souder.css')) err(`habillage : la page du guide ${g} (base du PDF) charge souder.css`);
  }

  // ---- 2. images d'Olu ----
  const dossierOlu = join(RACINE, 'src', 'assets', 'img', 'olu');
  for (const f of readdirSync(dossierOlu)) {
    const ko = statSync(join(dossierOlu, f)).size / 1024;
    if (ko > 100) err(`habillage : src/assets/img/olu/${f} pèse ${ko.toFixed(0)} Ko (maximum 100 Ko)`);
  }
  if (!existsSync(join(dossierOlu, 'montre.png'))) err('habillage : src/assets/img/olu/montre.png est absent (pose « montre du doigt »)');

  // ---- 3. accueil et accroche Explorer ----
  const accueil = join(SITE, 'index.html');
  if (existsSync(accueil)) {
    const html = readFileSync(accueil, 'utf8');
    if (!html.includes('Guides de soudure de la carte n3-universal')) err('habillage : le titre « Guides de soudure de la carte n3-universal » a disparu de l\'accueil (une vérification de déploiement le cherche)');
    const explorer = existsSync(join(SITE, 'explorer', 'index.html'));
    const lien = /href="\/explorer\/"/.test(html);
    if (lien && !explorer) err('habillage : l\'accueil lie /explorer/ alors que la page n\'existe pas (lien mort)');
    if (!lien && explorer) err('habillage : la page /explorer/ existe mais l\'accueil ne la propose pas');
    if (!lien && !/bientôt/.test(html)) err('habillage : Explorer devrait être marqué « bientôt » tant que /explorer/ n\'existe pas');
    // le menu des autres pages (ici une page de guide) suit la même règle
    const guide = join(SITE, 'guide', 'msp1', 'index.html');
    if (existsSync(guide)) {
      const menu = readFileSync(guide, 'utf8');
      const lienMenu = /<nav aria-label="Modes">[\s\S]*?href="\/explorer\/"[\s\S]*?<\/nav>/.test(menu);
      if (lienMenu !== explorer) err(`habillage : le menu d'une page de guide ${lienMenu ? 'lie' : 'ne lie pas'} /explorer/ alors que la page ${explorer ? 'existe' : 'n\'existe pas'}`);
    }
    info(`habillage : Explorer ${explorer ? 'actif' : '« bientôt »'} (accueil et menu)`);
  }

  // ---- 4. polices et feuilles de style : rien d'externe ----
  for (const f of ['site.css', 'souder.css']) {
    const css = readFileSync(join(RACINE, 'src', 'assets', 'css', f), 'utf8');
    for (const m of css.matchAll(/url\(\s*['"]?(https?:)?\/\/[^)]+\)/g)) err(`habillage : ${f} charge une ressource externe : ${m[0]}`);
    if (/@import/.test(css)) err(`habillage : ${f} utilise @import`);
  }
}
