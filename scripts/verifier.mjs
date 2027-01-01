// Contrôles du site buildiot, lancés en CI sur chaque PR (après build et PDF).
// Une erreur fait échouer la CI ; un avertissement est listé mais laisse passer.
// Usage : npm run build && npm run pdf && npm run verifier
//
// Dans l'ordre : forme des données (profils, points ouverts, couleurs), 1 données importées,
// 2 rôles et pièces citées, 3 étapes, 4 marques de relecture, 5 site construit (liens, rien
// d'externe, pas d'adresse e-mail), 6 sécurité (référence figée data/securite.lock.json, puis
// texte des guides retrouvé mot pour mot dans les pages), 7 PDF, 8 cache du serveur,
// 9 contrôles de scripts/controles/*.mjs (un fichier par chantier).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marquer } from '../lib/rendu.mjs';
import { blocsDuGuide, controlerSecurite, lireGuides, lireReference, MOTS_SECURITE, FICHIER_REFERENCE, COMMANDE } from './figer-securite.mjs';
import { indexer, lireFiches } from '../lib/fiches.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(RACINE, '_site');
const erreurs = [];
const avertissements = [];
const infos = [];
const err = (m) => erreurs.push(m);
const avert = (m) => avertissements.push(m);
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');

function fichiers(dossier, ext) {
  const out = [];
  for (const n of readdirSync(dossier)) {
    const f = join(dossier, n);
    if (statSync(f).isDirectory()) out.push(...fichiers(f, ext));
    else if (!ext || f.endsWith(ext)) out.push(f);
  }
  return out;
}
// Ces trois outils sont aussi passés aux contrôles de scripts/controles/ (objet de contexte, en fin de fichier).
/** Texte d'une page HTML : scripts et balises retirés, entités usuelles décodées. */
const texteBrut = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, '&');
/** Comparaison souple : lettres et chiffres seulement, en minuscules (la ponctuation et les signes sont perdus). */
const normaliser = (t) => t.replace(/\*\*|__|`|\\/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
/** Pages HTML du site construit (chemins complets) ; liste vide tant que « npm run build » n'a pas tourné. */
const pages = existsSync(SITE) ? fichiers(SITE, '.html') : [];

// ---------- 1. Données importées : empreintes et schéma ----------
const provenance = JSON.parse(lire('source/n3u/PROVENANCE.json'));
for (const [f, sha] of Object.entries(provenance.fichiers)) {
  const chemin = join(RACINE, 'source/n3u', f);
  if (!existsSync(chemin)) { err(`source/n3u/${f} : absent (listé dans PROVENANCE.json)`); continue; }
  const calc = createHash('sha256').update(readFileSync(chemin)).digest('hex');
  if (calc !== sha) err(`source/n3u/${f} : empreinte différente de PROVENANCE.json (fichier modifié à la main ?)`);
}

// Une faute de forme dans data/profils.yml, data/a-trancher.yml ou un guide arrête tout ici, avec son
// message (lib/modele.mjs lit la liste des profils dès son chargement : d'où l'import dans le « try »).
let modele, controlerPoints, refsCitees, GUIDES;
try {
  const m = await import('../lib/modele.mjs');
  ({ controlerPoints, refsCitees, GUIDES } = m);
  modele = m.charger();
} catch (e) {
  console.log(`  ✗ ${e.message}`);
  console.log('\n1 erreur(s) : le modèle des guides ne se charge pas, les autres contrôles n\'ont pas tourné.');
  process.exit(1);
}
// Points de data/a-trancher.yml pas encore décidés que le site n'affiche nulle part.
for (const m of controlerPoints(modele.points, Object.fromEntries(modele.profils.map((p) => [p.id, Object.keys(p.pieces)]))).avertissements) {
  avert(`data/a-trancher.yml : ${m}`);
}
// Couleurs : celles de data/profils.yml ne sont lues par aucune page ; la couleur affichée est
// « --guide » dans src/assets/css/site.css. Les deux doivent rester les mêmes.
{
  const css = lire('src/assets/css/site.css');
  const reglages = Object.fromEntries(modele.guides.map((g) => [g.id, g]));
  for (const [id, g] of Object.entries(reglages)) {
    if (!g.couleur) continue;
    const regle = id === 'commun' ? css.match(/:root\s*\{[^}]*?--guide:\s*(#[0-9a-fA-F]{3,8})/) : css.match(new RegExp(`\\[data-guide='${id}'\\]\\s*\\{[^}]*?--guide:\\s*(#[0-9a-fA-F]{3,8})`));
    if (!regle) avert(`couleur du guide ${id} : règle « --guide » introuvable dans src/assets/css/site.css`);
    else if (regle[1].toLowerCase() !== String(g.couleur).toLowerCase()) avert(`couleur du guide ${id} : ${g.couleur} dans data/profils.yml, ${regle[1]} dans src/assets/css/site.css (c'est le CSS qui s'affiche)`);
  }
}
// Fiches pièces : une pièce qui a sa fiche n'est pas signalée « rôle repris des données ».
const fiches = indexer(lireFiches().variantes);
for (const p of Object.values(modele.profils)) {
  const brut = JSON.parse(lire(`source/n3u/${p.id}/etapes.json`));
  for (const cle of ['profil', 'revision_carte', 'quantite_totale', 'etapes', 'pieces']) {
    if (!(cle in brut)) err(`${p.id}/etapes.json : clé « ${cle} » absente`);
  }
  if (brut.pieces.length !== brut.quantite_totale) err(`${p.id} : ${brut.pieces.length} pièces pour quantite_totale ${brut.quantite_totale}`);
  const etapeDe = Object.fromEntries(brut.pieces.map((x) => [x.ref, x.etape]));
  for (const x of brut.pieces) {
    for (const k of ['ref', 'etape', 'valeur', 'empreinte', 'polarise', 'orientation']) {
      if (!(k in x)) err(`${p.id} ${x.ref || '?'} : champ « ${k} » absent`);
    }
    if (x.polarise && !x.orientation?.marque) err(`${p.id} ${x.ref} : polarisée sans repère de sens`);
    // poser_avant : X se pose avant Y, donc à une étape antérieure ou égale
    for (const y of x.poser_avant || []) {
      if (!(y in etapeDe)) continue; // pièce non posée sur ce profil
      if (etapeDe[x.ref] > etapeDe[y]) err(`${p.id} : ${x.ref} (étape ${etapeDe[x.ref]}) doit se poser avant ${y} (étape ${etapeDe[y]})`);
    }
  }
  const refsEtapes = brut.etapes.flatMap((e) => e.lignes.flatMap((l) => l.refs));
  const refsPieces = new Set(brut.pieces.map((x) => x.ref));
  for (const r of refsEtapes) if (!refsPieces.has(r)) err(`${p.id} : ${r} dans une étape mais pas dans la liste des pièces`);
  for (const r of refsPieces) if (!refsEtapes.includes(r)) err(`${p.id} : ${r} orpheline (dans aucune étape)`);

  // ---------- 2. Chaque pièce a un rôle ; chaque pièce est citée dans le guide ----------
  const sansRoleGuide = [];
  for (const piece of Object.values(p.pieces)) {
    if (!piece.role && !piece.roleTechnique) err(`${p.id} ${piece.ref} : aucun rôle (ni guide ni données)`);
    else if (!piece.role && !fiches.has(`${p.id}/${piece.ref}`)) sansRoleGuide.push(piece.ref);
  }
  if (sansRoleGuide.length) avert(`${p.id} : rôle repris des données faute de phrase dans le guide et de fiche pour ${sansRoleGuide.join(', ')}`);
  // « C1 à C9 » désigne aussi les contrôles : refsCitees ne les prend pas pour des condensateurs.
  const cites = refsCitees(p.sections);
  const nonCitees = [...refsPieces].filter((r) => !cites.has(r));
  if (nonCitees.length) avert(`${p.id} : pièces jamais citées dans le texte du guide : ${nonCitees.join(', ')}`);

  // ---------- 3. Étapes : toutes ont un texte de guide ----------
  for (const e of p.etapes) if (!e.sectionId) err(`${p.id} : étape ${e.n} sans section de guide correspondante`);
}

// ---------- 4. Marqueurs de relecture et contenus à venir ----------
for (const g of GUIDES) {
  const md = lire(`data/guides/${g}.md`);
  const relire = (md.match(/\[RELIRE[^\]]*\]/g) || []).length;
  const aVenir = [...md.matchAll(/\[(IMAGE|PHOTO|À COMPLÉTER)[^\]]*\]/g)].map((m) => m[0].slice(0, 60));
  const aVerifier = (md.match(/\[(?:ATTENTION )?(?:à vérifier|À VÉRIFIER|À CONFIRMER)[^\]]*\]/g) || []).length;
  infos.push(`${g} : ${relire} marque(s) RELIRE (retirées du rendu), ${aVerifier} point(s) « à vérifier » affichés, ${aVenir.length} contenu(s) à venir${aVenir.length ? ' : ' + aVenir.join(' | ') : ''}`);
}

// ---------- 6a. Sécurité : référence figée ----------
// Un avertissement retiré ou adouci change le guide et la page en même temps : on compare donc les
// guides à data/securite.lock.json, écrit par « node scripts/figer-securite.mjs » une fois le
// changement validé. Passage figé absent ou passage de sécurité non figé : erreur.
const textesGuides = lireGuides(GUIDES);
{
  const reference = lireReference();
  if (!reference) err(`${FICHIER_REFERENCE} absent ou illisible : lancer « ${COMMANDE} »`);
  else {
    const ecarts = controlerSecurite(reference, textesGuides);
    for (const m of ecarts) err(m);
    if (!ecarts.length) infos.push(`sécurité : ${Object.values(reference.guides).reduce((n, l) => n + l.length, 0)} passage(s) figé(s) dans ${FICHIER_REFERENCE}, tous présents dans les guides, aucun passage nouveau`);
  }
}

// ---------- 5. Site construit ----------
if (!existsSync(SITE)) {
  err('_site absent : lancer « npm run build » avant « npm run verifier »');
} else {
  const ids = new Map();
  for (const f of pages) ids.set(f, new Set([...readFileSync(f, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  for (const f of pages) {
    const html = readFileSync(f, 'utf8');
    const ici = f.replace(SITE, '') || '/';
    if (/\[RELIRE/.test(html)) err(`${ici} : marque [RELIRE…] restée dans la page`);
    if (/<(?:script|link|img)[^>]+(?:src|href)="(?:https?:)?\/\//.test(html)) err(`${ici} : ressource chargée hors du site (CDN interdit)`);
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(texteBrut(html).replace(/@ ?[0-9a-f]{7}/g, ''))) err(`${ici} : adresse e-mail dans la page (dépôt public)`);
    // liens internes
    for (const [, attr, url] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|data:|javascript:)/.test(url) || url.includes('${') || url.includes('{{')) continue;
      const [chemin, ancre] = url.split('#');
      let cible = f;
      if (chemin) {
        if (!chemin.startsWith('/')) continue; // relatifs : absents du site
        let c = join(SITE, chemin.split('?')[0]);
        if (existsSync(c) && statSync(c).isDirectory()) c = join(c, 'index.html');
        if (!existsSync(c)) { err(`${ici} : lien ${attr}="${url}" cassé`); continue; }
        cible = c;
      }
      if (ancre && cible.endsWith('.html') && !ids.get(cible)?.has(ancre)) err(`${ici} : ancre #${ancre} introuvable`);
    }
  }

  // ---------- 6b. Texte des guides retrouvé mot pour mot dans les pages ----------
  // Chaque bloc de chaque guide (paragraphe, puce, ligne de tableau) doit se retrouver dans la page
  // du guide, base du PDF : mêmes mots, mêmes chiffres, mêmes signes (≥, ≤, ±), même ponctuation.
  // Seuls les espaces sont ignorés. Le rendu (marques, liens de glossaire) ne peut donc rien changer.
  const serrer = (t) => t.replace(/\s+/g, '');
  const echapper = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  for (const g of GUIDES) {
    const page = join(SITE, 'guide', g, 'index.html');
    if (!existsSync(page)) { err(`/guide/${g}/ absente`); continue; }
    const html = readFileSync(page, 'utf8');
    // Le pied de page du PDF reprend cette ligne : elle porte le numéro de révision du texte.
    if (!/révision \d+ du guide/.test(html)) err(`/guide/${g}/ : numéro de révision du texte absent (« révision N du guide »)`);
    const rendu = serrer(texteBrut(html));
    let n = 0;
    let securite = 0;
    for (const bloc of blocsDuGuide(textesGuides[g])) {
      const t = serrer(texteBrut(marquer(echapper(bloc.texte))));
      if (!t) continue;
      n += 1;
      const deSecurite = MOTS_SECURITE.test(bloc.texte) || MOTS_SECURITE.test(bloc.entete);
      if (deSecurite) securite += 1;
      if (!rendu.includes(t)) err(`${g} : ${deSecurite ? 'avertissement' : 'texte du guide'} absent ou modifié dans la page /guide/${g}/ : « ${bloc.texte.slice(0, 90)}… »`);
    }
    infos.push(`${g} : ${n} bloc(s) du guide retrouvé(s) mot pour mot dans la page, dont ${securite} passage(s) de sécurité`);
  }

  // ---------- 7. Un PDF par guide ----------
  for (const g of GUIDES) {
    const pdf = join(SITE, 'pdf', `guide-${g}.pdf`);
    if (!existsSync(pdf)) err(`PDF absent : /pdf/guide-${g}.pdf (lancer « npm run pdf »)`);
    else if (statSync(pdf).size < 50_000) err(`PDF suspect (trop petit) : /pdf/guide-${g}.pdf`);
  }
}

// ---------- 8. Cache du serveur ----------
// Une page neuve ne doit pas tourner avec un vieux script ou de vieilles données : chaque sorte de
// fichier texte servi doit avoir sa règle « Cache-Control » dans deploy/.htaccess.
if (existsSync(SITE) && existsSync(join(RACINE, 'deploy', '.htaccess'))) {
  const TEXTE = ['html', 'css', 'js', 'mjs', 'json', 'svg', 'txt', 'xml', 'webmanifest'];
  const regles = [...lire('deploy/.htaccess').matchAll(/<FilesMatch\s+"([^"]+)"\s*>([\s\S]*?)<\/FilesMatch>/g)]
    .filter((m) => /Header\s+(?:always\s+)?set\s+Cache-Control/i.test(m[2]))
    .flatMap((m) => { try { return [new RegExp(m[1])]; } catch { return []; } });
  const servies = new Set(fichiers(SITE).map((f) => (f.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase()).filter((e) => TEXTE.includes(e)));
  const sansRegle = [...servies].filter((e) => !regles.some((r) => r.test(`fichier.${e}`))).sort();
  if (sansRegle.length) avert(`cache : aucune règle « Cache-Control » de deploy/.htaccess ne couvre les fichiers ${sansRegle.map((e) => `.${e}`).join(', ')} (le navigateur peut garder une vieille version)`);
}

// ---------- 9. Contrôles des chantiers ----------
// Chaque fichier scripts/controles/<nom>.mjs exporte par défaut une fonction (async ou non) qui
// reçoit { modele, RACINE, SITE, err, avert, info, pages, texteBrut, normaliser } :
//   err, avert, info : signaler une erreur, un avertissement, une information ;
//   pages : chemins des pages HTML du site construit ; texteBrut(html) : texte d'une page ;
//   normaliser(texte) : comparaison souple (lettres et chiffres, en minuscules).
// Ajouter un contrôle = ajouter un fichier (tout fichier .mjs du dossier est appelé).
const dossierControles = join(RACINE, 'scripts', 'controles');
if (existsSync(dossierControles)) {
  for (const nom of readdirSync(dossierControles).filter((n) => n.endsWith('.mjs')).sort()) {
    const mod = await import(pathToFileURL(join(dossierControles, nom)).href);
    await mod.default({ modele, RACINE, SITE, err, avert, info: (m) => infos.push(m), pages, texteBrut, normaliser });
  }
}

// ---------- Bilan ----------
for (const m of infos) console.log(`  · ${m}`);
for (const m of avertissements) console.log(`  ⚠ ${m}`);
for (const m of erreurs) console.log(`  ✗ ${m}`);
console.log(`\n${erreurs.length} erreur(s), ${avertissements.length} avertissement(s).`);
process.exit(erreurs.length ? 1 : 0);
