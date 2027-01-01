// Contrôles des fiches pièces. Chargé par scripts/verifier.mjs.
// Bloquants (err) :
//  - chaque pièce posée de chaque profil a une fiche, avec ses deux niveaux non vides ;
//  - aucune fiche orpheline (référence inexistante ou non posée sur le profil), aucun doublon ;
//  - aucun chiffre électrique sans étiquette (règle documentée dans lib/fiches.mjs) ;
//  - chaque résistance et chaque condensateur dit s'il est précis ou tolérant : la plage (celle des données de
//    la carte) est entre parenthèses à côté de la valeur dans la fiche et dans le guide du profil, et la fiche
//    a son paragraphe « Précis ou tolérant ? » ;
//  - les champs de tolérance des données se lisent : classe PRÉCIS ou TOLÉRANT, plage lisible qui encadre la
//    valeur posée (ou valeur seule, « rapport… », « toute valeur… »), étiquette de preuve (lib/tolerances.mjs) ;
//  - data/alternatives.yml est bien formé ; tout texte de tolérance ou d'alternatives qui porte un chiffre
//    porte une étiquette, et une alternative [à vérifier] ne cite pas de fichier source ;
//  - aucune marque [RELIRE dans les fiches ni dans les pages /piece/ ;
//  - chaque fiche d'une pièce d'alimentation reprend l'avertissement du guide et y renvoie ;
//  - chaque page de fiche existe, et le mode Souder porte son adresse (d.pieces[ref].f) ;
//  - Souder et l'Explorer disent la même chose de chaque pièce (valeur, rôle, alimentation, adresse de la fiche) ;
//  - chaque étape de Souder liste ses emplacements laissés vides (`vides`) ;
//  - le texte des cases des contrôles de Souder n'a pas de lien (un appui sur le texte coche la case) ;
//  - aucune page /piece/** ne montre une note de travail (« prompt », « à trancher avec ») ni une valeur
//    cassée (undefined, NaN, [object) ; la valeur d'une résistance ou d'un condensateur y est écrite en clair,
//    et les étiquettes de preuve y sont rendues comme dans les guides (jamais entre crochets).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { GUIDES, PROFILS } from '../../lib/modele.mjs';
import { join } from 'node:path';
import { marquer } from '../../lib/rendu.mjs';
import { lireFiches, urlFiche, piecesAlim, chiffresSansEtiquette, nominauxPiece, nominauxDeValeur, videsParEtape, regleAlim } from '../../lib/fiches.mjs';
import { defautTolerance, lireAlternatives } from '../../lib/tolerances.mjs';

/** Le texte de tolérance est-il écrit dans une parenthèse du texte ? « (470 µF, 16 V, tolérant : 220–680 µF [estimé]) » */
export function entreParentheses(texte, tolerance) {
  const exact = tolerance.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\([^()]*${exact}\\)`).test(texte);
}

/** Données JSON embarquées dans une page (« donnees-souder », « donnees-explorer »), ou null. */
function donneesPage(fichier, id) {
  if (!existsSync(fichier)) return null;
  const m = readFileSync(fichier, 'utf8').match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
  return m ? JSON.parse(m[1]) : null;
}
/** Ce qu'une page ne doit jamais montrer : note de travail du générateur, valeur cassée. */
const INTERDITS = [/\bprompt\b/i, /à trancher avec/i, /à confirmer par les guides/i, /\bundefined\b/, /\bNaN\b/, /\[object\b/];
/** Étiquette de preuve restée entre crochets : elle doit être rendue en pastille (ou surlignée pour « à vérifier »). */
const CROCHETS = /\[(?:mesuré|simulé|estimé|calculé|(?:ATTENTION )?(?:à vérifier|À VÉRIFIER|À CONFIRMER))[^\]]*\]/;
/** Valeur en notation des données (« 4.7k », « 100n », « 1000u/16V ») : l'élève doit lire « 4,7 kΩ », « 100 nF ». */
const NOTATION_BRUTE = /^\d+(?:\.\d+)?(?:[kM]|[pnuµ](?:\/\d+(?:\.\d+)?V)?)?$/;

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

/** Citations « … » qu'une fiche attribue au guide (le mot « guide » juste avant) : elles doivent y être mot pour mot. */
export function citationsDuGuide(texte) {
  return [...texte.matchAll(/«\s*([^«»]{25,}?)\s*»/g)].filter((m) => /guide/i.test(texte.slice(Math.max(0, m.index - 80), m.index))).map((m) => m[1]);
}

/**
 * Tolérances et alternatives, telles que le site les affiche (textes produits par lib/tolerances.mjs,
 * que la règle des fiches ne voit pas) : forme des données, étiquettes, source citée.
 */
function controleTolerances({ modele, err, avert }) {
  const alt = lireAlternatives();
  for (const pb of alt.problemes) err(`alternatives : ${pb}`);
  const valeurs = new Set(modele.profils.flatMap((p) => Object.values(p.pieces).map((x) => String(x.valeur))));
  for (const cle of Object.keys(alt.pieces)) {
    if (!valeurs.has(cle) && !Object.values(alt.debuts).includes(alt.pieces[cle])) avert?.(`data/alternatives.yml ${cle} : aucune pièce posée ne porte cette valeur`);
  }
  for (const debut of Object.keys(alt.debuts)) {
    if (![...valeurs].some((v) => v.startsWith(debut))) avert?.(`data/alternatives.yml debuts « ${debut} » : aucune pièce posée ne commence ainsi`);
  }
  const vus = new Set();
  for (const p of modele.profils) {
    for (const x of Object.values(p.pieces)) {
      const defaut = defautTolerance(x);
      if (defaut) err(`${p.id} ${x.ref} : tolérance des données de la carte : ${defaut}`);
      for (const [nom, texte] of [['tolérance', x.tol?.texte], ['alternatives', x.alt?.texte]]) {
        if (texte == null || vus.has(`${nom}|${texte}`)) continue;
        vus.add(`${nom}|${texte}`);
        const ou = `${p.id} ${x.ref} (${nom})`;
        if (/^\s*(\[[^\]]*\])?\s*$/.test(texte)) err(`${ou} : texte vide ou réduit à une étiquette`);
        if (/undefined|NaN|\[object/.test(texte)) err(`${ou} : valeur cassée dans « ${texte} »`);
        // Le texte entier compte pour une phrase : son étiquette, écrite à la fin, vaut pour tous ses chiffres.
        for (const f of chiffresSansEtiquette(texte.replace(/;/g, ','))) err(`${ou} : « ${f.brut} » sans étiquette dans « ${texte.slice(0, 110)} »`);
      }
      // [à vérifier] = connaissance générale : aucun fichier de la carte n'est cité comme source.
      if (x.alt && x.alt.tag !== '[estimé]' && /\.(?:md|py)\b/.test(x.alt.texte)) err(`${p.id} ${x.ref} : alternative ${x.alt.tag} qui cite un fichier source`);
    }
  }
}

export default function controleFiches({ modele, RACINE, SITE, err, avert, info }) {
  controleTolerances({ modele, err, avert });
  const { variantes, problemes } = lireFiches();
  const sansMarques = (t) => normaliser(t.replace(/\[RELIRE[^\]]*\]/g, ''));
  const textesGuides = GUIDES.map((g) => sansMarques(readFileSync(join(RACINE, 'data', 'guides', `${g}.md`), 'utf8'))).join(' | ');
  for (const p of problemes) err(`fiches : ${p}`);

  const profils = Object.fromEntries(modele.profils.map((p) => [p.id, p]));
  const couvert = new Map(); // « profil/ref » → variante
  let nbFiches = 0;

  for (const v of variantes) {
    const ou = `data/fiches/${v.fichier}.yml ${v.ref}`;
    for (const champ of ['generique', 'plus_loin']) {
      if (/\[RELIRE/.test(v[champ])) err(`${ou} : marque [RELIRE…] dans « ${champ} »`);
      for (const c of citationsDuGuide(v[champ])) {
        if (!textesGuides.includes(sansMarques(c))) err(`${ou} : citation attribuée au guide introuvable mot pour mot : « ${c.slice(0, 90)} »`);
      }
    }
    for (const pid of v.profils) {
      if (!PROFILS.includes(pid)) { err(`${ou} : profil inconnu « ${pid} »`); continue; }
      const p = profils[pid];
      const piece = p.pieces[v.ref];
      if (!piece) {
        const nonPosee = p.nonPoses.includes(v.ref);
        err(`${ou} : fiche orpheline sur ${pid} (${nonPosee ? 'pièce non posée sur ce profil' : 'référence inexistante'})`);
        continue;
      }
      const cle = `${pid}/${v.ref}`;
      if (couvert.has(cle)) { err(`${ou} : deux fiches pour ${v.ref} sur ${pid}`); continue; }
      couvert.set(cle, v);
      nbFiches += 1;
      if (!v.generique) err(`${ou} (${pid}) : texte générique vide`);
      if (!v.plus_loin) err(`${ou} (${pid}) : « Pour aller plus loin » vide`);
      for (const r of v.voir) if (!p.pieces[r]) err(`${ou} (${pid}) : renvoi vers ${r}, pièce non posée sur ce profil`);
      // Précis ou tolérant : la plage des données de la carte est dans le texte de la fiche et dans le guide.
      if (piece.tol) {
        if (!entreParentheses(v.generique, piece.tol.texte)) err(`${ou} (${pid}) : la tolérance « ${piece.tol.texte} » manque, entre parenthèses, dans le texte générique`);
        if (!/\*\*Précis(?:e)? ou tolérant(?:e)? \?\*\*/.test(v.plus_loin)) err(`${ou} (${pid}) : paragraphe « Précis ou tolérant ? » manquant dans « Pour aller plus loin »`);
        const guide = readFileSync(join(RACINE, 'data', 'guides', `${pid}.md`), 'utf8');
        if (!guide.includes(`${piece.tol.classe} : ${piece.tol.plage}`)) err(`${ou} (${pid}) : la tolérance « ${piece.tol.classe} : ${piece.tol.plage} » manque dans data/guides/${pid}.md`);
      }
      // Chiffres électriques sans étiquette (règle : lib/fiches.mjs).
      const nominaux = nominauxPiece(piece, v);
      const nominauxDe = (r) => (p.pieces[r] ? nominauxDeValeur(p.pieces[r].valeur, r) : []);
      for (const champ of ['generique', 'plus_loin']) {
        for (const f of chiffresSansEtiquette(v[champ], nominaux, nominauxDe)) {
          err(`${ou} (${pid}, ${champ}) : « ${f.brut} » sans étiquette dans « ${f.phrase.slice(0, 110)} »`);
        }
      }
    }
  }

  // Chaque pièce posée a sa fiche.
  for (const p of modele.profils) {
    const manquent = Object.keys(p.pieces).filter((r) => !couvert.has(`${p.id}/${r}`));
    if (manquent.length) err(`${p.id} : ${manquent.length} pièce(s) posée(s) sans fiche : ${manquent.join(', ')}`);
  }
  info(`fiches : ${nbFiches} fiche(s) pour ${modele.profils.reduce((n, p) => n + Object.keys(p.pieces).length, 0)} pièces posées (${variantes.length} texte(s) dans data/fiches/)`);

  // ---------- Pages construites ----------
  if (!existsSync(SITE)) return;
  const regleGuide = regleAlim(modele.commun);
  if (!regleGuide) err('guide commun : avertissement « Règle. » de la section 8 introuvable (fiches des pièces d’alimentation)');
  const regle = regleGuide ? normaliser(texteBrut(marquer(regleGuide.md))) : '';
  const lienRegle = regleGuide ? `href="/guide/commun/#${regleGuide.section.id}"` : null;

  const vides = videsParEtape(modele.profils);
  const sansScript = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ');
  const interdits = (url, html) => {
    for (const re of INTERDITS) {
      const m = sansScript(html).match(re);
      if (m) err(`${url} : « ${m[0]} » dans la page (note de travail ou valeur cassée)`);
    }
    const brut = sansScript(html).match(CROCHETS);
    if (brut) err(`${url} : étiquette « ${brut[0]} » affichée entre crochets (attendu : pastille, comme dans les guides)`);
  };
  for (const p of modele.profils) {
    const alims = piecesAlim(p);
    const indexProfil = join(SITE, 'piece', p.id, 'index.html');
    if (!existsSync(indexProfil)) err(`/piece/${p.id}/ absente`);
    else {
      const html = readFileSync(indexProfil, 'utf8');
      interdits(`/piece/${p.id}/`, html);
      for (const m of html.matchAll(/<span class="fiches-valeur">([^<]*)<\/span>/g)) {
        if (NOTATION_BRUTE.test(m[1].trim())) err(`/piece/${p.id}/ : valeur « ${m[1]} » en notation des données (attendu : 4,7 kΩ, 100 nF…)`);
      }
    }
    // Accroche du mode Souder : d.pieces[ref].f
    const donnees = donneesPage(join(SITE, 'souder', p.id, 'index.html'), 'donnees-souder');
    const explorer = donneesPage(join(SITE, 'explorer', p.id, 'index.html'), 'donnees-explorer');
    if (donnees) {
      // Emplacements laissés vides : ceux de lib/fiches.mjs, étape par étape.
      for (const e of donnees.etapes) {
        const attendu = vides[p.id][e.n] || [];
        if (JSON.stringify(e.vides) !== JSON.stringify(attendu)) err(`/souder/${p.id}/ : étape ${e.n}, emplacements vides « ${(e.vides || []).join(', ')} » au lieu de « ${attendu.join(', ')} »`);
        for (const r of e.vides || []) if (p.pieces[r] || !p.nonPoses.includes(r)) err(`/souder/${p.id}/ : étape ${e.n}, ${r} listée vide alors qu'elle est posée sur ce profil`);
        // La valeur affichée d'un lot est lisible ; sa clé garde la notation des données (avancement des élèves).
        for (const l of e.lots) {
          if (/^[RC]\d/.test(l.refs[0]) && NOTATION_BRUTE.test(l.valeur)) err(`/souder/${p.id}/ : lot ${l.cle}, valeur « ${l.valeur} » en notation des données`);
        }
      }
    }
    // Cases des contrôles : aucun lien dans le texte, sinon un appui ouvre une définition au lieu de cocher.
    for (const c of donnees?.controles || []) {
      c.cases.forEach((t, i) => { if (/<a\b/.test(t)) err(`/souder/${p.id}/ : ${c.id}, case ${i + 1} : lien dans le texte de la case`); });
    }
    if (donnees && explorer) {
      // Souder et l'Explorer disent la même chose de chaque pièce.
      for (const ref of Object.keys(p.pieces)) {
        const a = donnees.pieces[ref];
        const b = explorer.pieces[ref];
        if (!a || !b) { err(`${p.id} ${ref} : absente des données de Souder ou de l'Explorer`); continue; }
        for (const [champ, nom] of [['v', 'valeur'], ['r', 'rôle'], ['a', 'drapeau « alimentation »'], ['f', 'adresse de la fiche'], ['t', 'tolérance'], ['al', 'alternatives']]) {
          if (JSON.stringify(a[champ]) !== JSON.stringify(b[champ])) err(`${p.id} ${ref} : ${nom} différent(e) entre Souder et l'Explorer`);
        }
        if (a.a !== alims.has(ref)) err(`${p.id} ${ref} : drapeau « alimentation » de Souder différent de la fiche`);
        if (/^[RC]\d/.test(ref) && NOTATION_BRUTE.test(a.v)) err(`${p.id} ${ref} : valeur « ${a.v} » en notation des données dans Souder`);
      }
    }
    for (const ref of Object.keys(p.pieces)) {
      if (!couvert.has(`${p.id}/${ref}`)) continue;
      const url = urlFiche(p.id, ref);
      const page = join(SITE, url, 'index.html');
      if (!existsSync(page)) { err(`${url} : page de fiche absente`); continue; }
      const html = readFileSync(page, 'utf8');
      if (/\[RELIRE/.test(html)) err(`${url} : marque [RELIRE…] dans la page`);
      interdits(url, html);
      if (/^[RC]\d/.test(ref)) {
        const titre = html.match(/<span class="fiche-valeur">([^<]*)<\/span>/)?.[1] ?? '';
        if (!titre || NOTATION_BRUTE.test(titre.trim())) err(`${url} : valeur « ${titre} » en notation des données dans le titre (attendu : 4,7 kΩ, 100 nF…)`);
      }
      if (!/<details[^>]*class="[^"]*fiche-plus-loin/.test(html)) err(`${url} : « Pour aller plus loin » absent`);
      if (alims.has(ref)) {
        if (lienRegle && !html.includes(lienRegle)) err(`${url} : pièce d'alimentation sans renvoi vers l'avertissement du guide commun`);
        if (regle && !normaliser(texteBrut(html)).includes(regle)) err(`${url} : avertissement du guide absent ou modifié`);
      }
      if (donnees && donnees.pieces?.[ref]?.f !== url) err(`/souder/${p.id}/ : ${ref} sans adresse de fiche (d.pieces.${ref}.f)`);
    }
  }
  // Aucune page de fiche en trop (fiche d'une pièce non posée).
  const dossier = join(SITE, 'piece');
  if (existsSync(dossier)) {
    for (const pid of readdirSync(dossier).filter((n) => PROFILS.includes(n))) {
      for (const ref of readdirSync(join(dossier, pid)).filter((n) => !n.endsWith('.html'))) {
        if (!couvert.has(`${pid}/${ref}`)) err(`/piece/${pid}/${ref}/ : page sans fiche (pièce non posée ?)`);
      }
    }
  }
}
