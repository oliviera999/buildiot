// Contrôles du site buildiot, lancés en CI sur chaque PR (après build et PDF).
// Une erreur fait échouer la CI ; un avertissement est listé mais laisse passer.
// Usage : npm run build && npm run pdf && npm run verifier
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marquer } from '../lib/rendu.mjs';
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
const texteBrut = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'");
const normaliser = (t) => t.replace(/\*\*|__|`|\\/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();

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
let modele, controlerPoints, GUIDES;
try {
  const m = await import('../lib/modele.mjs');
  ({ controlerPoints, GUIDES } = m);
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
  const texteGuide = p.sections.map((s) => s.md).join('\n');
  const cites = new Set(
    [...texteGuide.matchAll(/\b([A-Z]{1,3})(\d+)(?:\s*(?:à|-|–)\s*\1?(\d+))?/g)].flatMap((m) => {
      const a = Number(m[2]);
      const b = m[3] ? Number(m[3]) : a;
      return b >= a && b - a < 40 ? Array.from({ length: b - a + 1 }, (_, i) => `${m[1]}${a + i}`) : [`${m[1]}${a}`];
    }),
  );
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

// ---------- 5. Site construit ----------
if (!existsSync(SITE)) {
  err('_site absent : lancer « npm run build » avant « npm run verifier »');
} else {
  const pages = fichiers(SITE, '.html');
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

  // ---------- 6. Avertissements de sécurité conservés à l'identique ----------
  // Tout paragraphe du guide qui touche au 230 V, au secteur ou à l'alimentation doit se
  // retrouver, mot pour mot (hors mise en forme), dans la page du guide.
  const MOTS = /230\s?V|secteur|danger|jamais|ne (?:branche|touche|câble|soude)|débranch|mise sous tension|court-circuit|brûl|fusible|disjoncteur|polarit/i;
  for (const g of GUIDES) {
    const page = join(SITE, 'guide', g, 'index.html');
    if (!existsSync(page)) { err(`/guide/${g}/ absente`); continue; }
    const html = readFileSync(page, 'utf8');
    // Le pied de page du PDF reprend cette ligne : elle porte le numéro de révision du texte.
    if (!/révision \d+ du guide/.test(html)) err(`/guide/${g}/ : numéro de révision du texte absent (« révision N du guide »)`);
    const rendu = normaliser(texteBrut(html));
    const md = lire(`data/guides/${g}.md`).replace(/^---[\s\S]*?\n---\n/, '');
    let n = 0;
    for (const bloc of md.split(/\n\s*\n|\n(?=\s*[-*] )|\n(?=\|)/)) {
      if (!MOTS.test(bloc) || /^\s*!\[/.test(bloc)) continue;
      const propre = bloc
        .replace(/^\s*:::.*$/gm, ' ')
        .replace(/^\s*(?:#+|[-*]|\d+\.|\|)\s*/gm, ' ')
        .replace(/\|/g, ' ')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
      const t = normaliser(texteBrut(marquer(propre)));
      if (!t) continue;
      n += 1;
      if (!rendu.includes(t)) err(`${g} : avertissement absent ou modifié dans la page : « ${bloc.trim().slice(0, 90)}… »`);
    }
    infos.push(`${g} : ${n} passage(s) de sécurité retrouvé(s) à l'identique`);
  }

  // ---------- 7. Les cinq PDF ----------
  for (const g of GUIDES) {
    const pdf = join(SITE, 'pdf', `guide-${g}.pdf`);
    if (!existsSync(pdf)) err(`PDF absent : /pdf/guide-${g}.pdf (lancer « npm run pdf »)`);
    else if (statSync(pdf).size < 50_000) err(`PDF suspect (trop petit) : /pdf/guide-${g}.pdf`);
  }
}

// ---------- 8. Contrôles des autres chantiers ----------
// Chaque fichier scripts/controles/<nom>.mjs exporte par défaut une fonction (async ou non)
// qui reçoit { modele, RACINE, SITE, err, avert, info }. Ajouter un contrôle = ajouter un fichier.
const dossierControles = join(RACINE, 'scripts', 'controles');
if (existsSync(dossierControles)) {
  for (const nom of readdirSync(dossierControles).filter((n) => n.endsWith('.mjs')).sort()) {
    const mod = await import(pathToFileURL(join(dossierControles, nom)).href);
    await mod.default({ modele, RACINE, SITE, err, avert, info: (m) => infos.push(m) });
  }
}

// ---------- Bilan ----------
for (const m of infos) console.log(`  · ${m}`);
for (const m of avertissements) console.log(`  ⚠ ${m}`);
for (const m of erreurs) console.log(`  ✗ ${m}`);
console.log(`\n${erreurs.length} erreur(s), ${avertissements.length} avertissement(s).`);
process.exit(erreurs.length ? 1 : 0);
