// Contrôles du chantier « habillage atelier n³ » (lancés par scripts/verifier.mjs).
//  1. le décor d'écran (angles, papier ligné, rubans…) est dans @media screen : le PDF ne le voit pas ;
//  2. aucune image d'Olu de plus de 100 Ko, et la pose « montre » existe ;
//  3. l'accueil garde son titre exact ; l'accueil et le menu lient /explorer/, et la page existe ;
//  4. chaque page a sa description, sa couleur de navigateur et ses balises de partage ;
//  5. les polices viennent du site (aucune adresse externe dans les feuilles de style).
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

  // ---- 3. accueil : titre exact, et l'Explorer est lié depuis l'accueil et le menu ----
  const accueil = join(SITE, 'index.html');
  if (existsSync(accueil)) {
    const html = readFileSync(accueil, 'utf8');
    if (!html.includes('Guides de soudure de la carte n3-universal')) err('habillage : le titre « Guides de soudure de la carte n3-universal » a disparu de l\'accueil (une vérification de déploiement le cherche)');
    if (!existsSync(join(SITE, 'explorer', 'index.html'))) err('habillage : la page /explorer/ n\'existe pas alors que l\'accueil et le menu y mènent (lien mort)');
    if (!/<nav class="onglets"[\s\S]*?href="\/explorer\/"[\s\S]*?<\/nav>/.test(html)) err('habillage : l\'accueil ne propose pas l\'onglet /explorer/');
    if (!/<nav aria-label="Modes">[\s\S]*?href="\/explorer\/"[\s\S]*?<\/nav>/.test(html)) err('habillage : le menu ne lie pas /explorer/');
    // le pied de page donne la révision de la carte telle qu'elle est dans les données (« 0.3.0 »), sans chemin de fichier
    if (!/Carte n3-universal rev \d+(\.\d+)+ ·/.test(html)) err('habillage : le pied de page ne donne plus la révision de la carte sous la forme « rev 0.3.0 »');
  }

  // ---- 4. métadonnées de chaque page : description, couleur du navigateur, aperçu de partage ----
  const pages = [];
  (function parcourir(d) {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      if (f.isDirectory()) parcourir(join(d, f.name));
      else if (f.name.endsWith('.html')) pages.push(join(d, f.name));
    }
  })(SITE);
  const meta = (html, attribut, nom) => (html.match(new RegExp(`<meta ${attribut}="${nom}" content="([^"]*)"`)) || [])[1];
  for (const f of pages) {
    const html = readFileSync(f, 'utf8');
    const ou = f.slice(SITE.length);
    const description = meta(html, 'name', 'description');
    if (!description || !description.trim()) err(`habillage : ${ou} n'a pas de description`);
    if (!meta(html, 'name', 'theme-color')) err(`habillage : ${ou} n'a pas de balise theme-color`);
    if (!meta(html, 'property', 'og:title')) err(`habillage : ${ou} n'a pas de titre de partage (og:title)`);
    if (meta(html, 'property', 'og:description') !== description) err(`habillage : ${ou} : og:description diffère de la description`);
    const image = meta(html, 'property', 'og:image') || '';
    const chemin = image.replace(/^https:\/\/buildiot\.olution\.info/, '');
    if (!chemin.startsWith('/') || !existsSync(join(SITE, chemin))) err(`habillage : ${ou} : image de partage (og:image) absente du site : « ${image} »`);
  }
  info(`habillage : ${pages.length} pages avec description, theme-color et balises de partage`);

  // ---- 5. polices et feuilles de style : rien d'externe, dans toutes les feuilles publiées ----
  const dossierCss = join(SITE, 'css');
  const feuilles = existsSync(dossierCss) ? readdirSync(dossierCss).filter((f) => f.endsWith('.css')) : [];
  if (!feuilles.includes('site.css')) err('habillage : _site/css/site.css est absent (lancer « npm run build »)');
  for (const f of feuilles) {
    const css = readFileSync(join(dossierCss, f), 'utf8');
    for (const m of css.matchAll(/url\(\s*['"]?(https?:)?\/\/[^)]+\)/g)) err(`habillage : ${f} charge une ressource externe : ${m[0]}`);
    if (/@import/.test(css)) err(`habillage : ${f} utilise @import`);
  }
  info(`habillage : ${feuilles.length} feuilles de style sans ressource externe (${feuilles.join(', ')})`);
}
