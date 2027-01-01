// Contrôles de la publication (lancés par scripts/verifier.mjs, après build et PDF) :
//  1. deploy/.htaccess : cache des fichiers de texte, page 404, formulaires ;
//  2. les PDF : nombre de pages, poids annoncé dans les pages, aucun lien vers l'hôte fictif de scripts/pdf.py,
//     sommaire de la première page sans double numérotation ;
//  3. aucune feuille de style de src/assets/css/ ne charge de ressource hors du site ;
//  4. images d'étape : toute image citée par une page est publiée (liste IMAGES_CONVERTIES d'eleventy.config.js) ;
//  5. /licences.txt : les licences des fichiers tiers servis par le site (scripts, polices) sont publiées.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

/** Erreurs de deploy/.htaccess (texte du fichier) : cache, page 404, formulaires. */
export function controlerHtaccess(htaccess) {
  const erreurs = [];
  // Fichiers à nom fixe qui vont ensemble (page, style, script, données) : toujours revalidés, sinon une page
  // neuve peut tourner avec un ancien script après une publication.
  const blocs = [...htaccess.matchAll(/<FilesMatch "([^"]+)">\s*Header set Cache-Control "([^"]+)"/g)];
  for (const ext of ['html', 'css', 'js', 'json', 'txt']) {
    const bloc = blocs.find(([, motif]) => new RegExp(motif).test(`fichier.${ext}`));
    if (!bloc) erreurs.push(`deploy/.htaccess n'a aucune règle de cache pour les fichiers .${ext}`);
    else if (bloc[2] !== 'no-cache') erreurs.push(`deploy/.htaccess : les .${ext} doivent être en « no-cache » (trouvé : « ${bloc[2]} »)`);
  }
  if (!/^ErrorDocument 404 \/404\.html$/m.test(htaccess)) erreurs.push('deploy/.htaccess ne déclare pas « ErrorDocument 404 /404.html »');
  const csp = (htaccess.match(/Content-Security-Policy "([^"]+)"/) || [])[1] || '';
  const formulaires = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('form-action'));
  if (formulaires !== "form-action 'self'") erreurs.push(`la CSP doit garder « form-action 'self' » (trouvé : « ${formulaires || 'rien'} »)`);
  return erreurs;
}

/** Contenu décompressé des flux d'un PDF écrit par WeasyPrint (objets, liens, pages), en texte. */
export function fluxDuPdf(octets) {
  const brut = octets.toString('latin1');
  const morceaux = [];
  const motif = /\/Length (\d+)\s*>>\s*stream\r?\n/g;
  for (let m; (m = motif.exec(brut)); ) {
    const debut = m.index + m[0].length;
    const fin = debut + Number(m[1]);
    try { morceaux.push(inflateSync(octets.subarray(debut, fin)).toString('latin1')); } catch { /* image JPEG, police : pas du texte */ }
    motif.lastIndex = fin;
  }
  return morceaux.join('\n');
}

/** Erreurs de la première page d'un PDF (lignes de texte écrites par scripts/pdf.py) : sommaire numéroté deux fois. */
export function controlerPremierePage(lignes) {
  const erreurs = [];
  for (const l of lignes) {
    // Un numéro de liste seul (« 2. ») à côté d'un titre, ou collé devant un titre déjà numéroté.
    if (/^\d+\.$/.test(l.trim()) || /^\d+\.\s+(\d+\.\s|Étape\s)/.test(l)) erreurs.push(`sommaire numéroté deux fois : « ${l.slice(0, 60)} »`);
  }
  return erreurs;
}

/** Adresses externes d'une feuille de style (url(http…), url(//…), @import). */
export function adressesExternesCss(css) {
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [
    ...[...sansCommentaires.matchAll(/url\(\s*['"]?(?:https?:)?\/\/[^)]*\)/g)].map((m) => m[0]),
    ...[...sansCommentaires.matchAll(/@import[^;]*;?/g)].map((m) => m[0]),
  ];
}

const mo = (octets) => (octets / 1e6).toFixed(1).replace('.', ',');

export default function ({ modele, RACINE, SITE, err, info }) {
  // ---- 1. deploy/.htaccess ----
  for (const e of controlerHtaccess(readFileSync(join(RACINE, 'deploy', '.htaccess'), 'utf8'))) err(`publication : ${e}`);
  if (existsSync(SITE) && !existsSync(join(SITE, '404.html'))) err('publication : _site/404.html absent (page d\'erreur du site)');

  // ---- 2. PDF ----
  const fichierIndex = join(SITE, 'pdf', 'index.json');
  if (existsSync(join(SITE, 'pdf'))) {
    const index = existsSync(fichierIndex) ? JSON.parse(readFileSync(fichierIndex, 'utf8')) : null;
    if (!index) err('publication : _site/pdf/index.json absent (lancer « npm run pdf »)');
    // Poids annoncé aux élèves à côté des liens (« moins de 4 Mo », écrit dans eleventy.config.js) : il doit être vrai.
    const annonce = (p) => (existsSync(join(SITE, p)) ? (readFileSync(join(SITE, p), 'utf8').replace(/<[^>]+>/g, '').match(/moins de (\d+)\s*Mo\b/) || [])[1] : null);
    const plafondMo = Number(annonce('imprimer/index.html'));
    if (!plafondMo) err('publication : /imprimer/ n\'annonce plus le poids maximal des PDF (« moins de N Mo »)');
    const bilan = [];
    const replis = new Set();
    for (const g of modele.guides) {
      const nom = `guide-${g.id}.pdf`;
      const pdf = join(SITE, 'pdf', nom);
      if (!existsSync(pdf)) continue; // déjà signalé par verifier (§7)
      const octets = statSync(pdf).size;
      if (plafondMo && octets >= plafondMo * 1e6) err(`publication : ${nom} pèse ${mo(octets)} Mo, alors que les pages annoncent « moins de ${plafondMo} Mo »`);
      if (plafondMo && Number(annonce(`guide/${g.id}/index.html`)) !== plafondMo) err(`publication : /guide/${g.id}/ n'annonce pas le même poids maximal que /imprimer/`);
      const contenu = fluxDuPdf(readFileSync(pdf));
      if (!contenu) { err(`publication : ${nom} illisible par le contrôle (aucun flux décompressé)`); continue; }
      if (contenu.includes('buildiot.local')) err(`publication : ${nom} garde un lien vers l'hôte fictif buildiot.local (scripts/pdf.py doit le réécrire)`);
      // Polices : Cabin et Raleway du site doivent être dans le PDF (sans « brotli », WeasyPrint ne lit pas les
      // WOFF2 et prend une police de la machine sans rien dire). Les autres polices sont des replis (symboles Ω, ≈…).
      const polices = [...new Set([...contenu.matchAll(/\/FontName\s*\/[A-Z]+\+([A-Za-z0-9]+)/g)].map((m) => m[1]))];
      for (const police of ['Cabin', 'Raleway']) if (!polices.includes(police)) err(`publication : ${nom} n'utilise pas la police ${police} du site (polices trouvées : ${polices.join(', ') || 'aucune'})`);
      for (const police of polices) if (!['Cabin', 'Raleway'].includes(police)) replis.add(police);
      const pages = (contenu.match(/\/Type\s*\/Page\b/g) || []).length;
      const fiche = index?.[nom];
      if (!fiche) { if (index) err(`publication : ${nom} absent de pdf/index.json (relancer « npm run pdf »)`); continue; }
      if (fiche.octets !== octets) err(`publication : pdf/index.json ne correspond plus à ${nom} (relancer « npm run pdf »)`);
      if (!(fiche.pages > 0)) err(`publication : ${nom} n'a aucune page`);
      else if (pages && pages !== fiche.pages) err(`publication : ${nom} : ${pages} pages dans le fichier, ${fiche.pages} dans pdf/index.json`);
      for (const e of controlerPremierePage(fiche.premiere_page || [])) err(`publication : ${nom}, page 1 : ${e}`);
      bilan.push(`${g.id} ${fiche.pages} p. ${mo(octets)} Mo`);
    }
    if (bilan.length) info(`publication : PDF ${bilan.join(', ')} (plafond annoncé : ${plafondMo} Mo)`);
    if (replis.size) info(`publication : PDF : police de la machine pour les signes absents de Cabin et Raleway (Ω, ≈, ≥…) : ${[...replis].join(', ')}`);
  }

  // ---- 3. Feuilles de style : rien d'externe (polices et images viennent du site) ----
  const dossierCss = join(RACINE, 'src', 'assets', 'css');
  const feuilles = readdirSync(dossierCss).filter((f) => f.endsWith('.css'));
  for (const f of feuilles) {
    for (const a of adressesExternesCss(readFileSync(join(dossierCss, f), 'utf8'))) err(`publication : ${f} charge une ressource hors du site : ${a}`);
  }
  info(`publication : .htaccess en ordre (cache revalidé, page 404) ; ${feuilles.length} feuilles de style sans adresse externe`);

  // ---- 4. Images d'étape : citées = publiées ----
  // eleventy.config.js ne convertit que les images de sa liste IMAGES_CONVERTIES. Une page qui en cite une autre
  // (src, href, srcset) afficherait un trou ; le mode Souder fabrique ses adresses dans le navigateur à partir de
  // l'image de chaque étape, que le contrôle des liens de verifier ne voit donc pas.
  if (existsSync(join(SITE, 'img'))) {
    const citees = new Set();
    // Adresse d'une image d'étape dans une page : « /img/<profil>/<nom>-<largeur>.webp ».
    const IMAGE_CITEE = new RegExp(`/img/(?:${modele.profils.map((p) => p.id).join('|')})/[a-z0-9-]+-\\d+\\.webp`, 'g');
    for (const f of readdirSync(SITE, { recursive: true })) {
      if (!f.endsWith('.html')) continue;
      for (const m of readFileSync(join(SITE, f), 'utf8').matchAll(IMAGE_CITEE)) citees.add(m[0].slice(1));
    }
    for (const p of modele.profils) {
      for (const e of p.etapes) if (e.image) for (const l of [800, 1600]) citees.add(`img/${p.id}/${e.image.replace(/\.png$/, '')}-${l}.webp`);
    }
    const manquantes = [...citees].filter((c) => !existsSync(join(SITE, c))).sort();
    for (const c of manquantes) err(`publication : image /${c} citée par une page mais pas publiée (ajouter son nom à IMAGES_CONVERTIES dans eleventy.config.js)`);
    const enTrop = modele.profils.flatMap((p) => {
      const dossier = join(SITE, 'img', p.id);
      return existsSync(dossier) ? readdirSync(dossier).filter((f) => f.endsWith('.webp')).map((f) => `img/${p.id}/${f}`).filter((c) => !citees.has(c)) : [];
    });
    const noms = [...new Set(enTrop.map((c) => c.split('/').pop().replace(/-\d+\.webp$/, '')))].sort();
    info(`publication : ${citees.size - manquantes.length} images d'étape publiées et citées${noms.length ? ` ; converties mais citées par aucune page : ${noms.join(', ')}` : ''}`);
  }

  // ---- 5. Licences des fichiers tiers ----
  // Tout script ou toute police de _site qui ne vient pas de src/assets/ est un fichier tiers : /licences.txt doit le citer.
  if (existsSync(join(SITE, 'js'))) {
    const licences = existsSync(join(SITE, 'licences.txt')) ? readFileSync(join(SITE, 'licences.txt'), 'utf8') : '';
    if (!licences) err('publication : _site/licences.txt absent (licences des fichiers tiers)');
    else {
      const aNous = new Set(readdirSync(join(RACINE, 'src', 'assets', 'js')));
      const tiers = [
        ...readdirSync(join(SITE, 'js')).filter((f) => !aNous.has(f)).map((f) => `/js/${f}`),
        ...(existsSync(join(SITE, 'polices')) ? [...new Set(readdirSync(join(SITE, 'polices')).map((f) => `/polices/${f.replace(/-latin-.*$/, '-latin-*.woff2')}`))] : []),
      ];
      for (const f of tiers) if (!licences.includes(f)) err(`publication : ${f} est un fichier tiers servi par le site, mais /licences.txt ne le cite pas (liste TIERS d'eleventy.config.js)`);
      for (const mot of ['Apache License', 'SIL OPEN FONT LICENSE', 'Permission is hereby granted']) if (!licences.includes(mot)) err(`publication : /licences.txt ne contient plus le texte « ${mot} »`);
      info(`publication : licences de ${tiers.length} fichiers tiers publiées dans /licences.txt`);
    }
  }
}
