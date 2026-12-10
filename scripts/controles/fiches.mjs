// Contrôles des fiches pièces (chantier F, jalon J2). Chargé par scripts/verifier.mjs.
// Bloquants (err) :
//  - chaque pièce posée de chaque profil a une fiche, avec ses deux niveaux non vides ;
//  - aucune fiche orpheline (référence inexistante ou non posée sur le profil), aucun doublon ;
//  - aucun chiffre électrique sans étiquette (règle documentée dans lib/fiches.mjs) ;
//  - chaque résistance et chaque condensateur dit s'il est précis ou tolérant : la plage (celle des données de
//    la carte) est entre parenthèses à côté de la valeur dans la fiche et dans le guide du profil, et la fiche
//    a son paragraphe « Précis ou tolérant ? » ;
//  - aucune marque [RELIRE dans les fiches ni dans les pages /piece/ ;
//  - chaque fiche d'une pièce d'alimentation reprend l'avertissement du guide et y renvoie ;
//  - chaque page de fiche existe, et le mode Souder porte son adresse (d.pieces[ref].f).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { GUIDES, PROFILS } from '../../lib/modele.mjs';
import { join } from 'node:path';
import { marquer } from '../../lib/rendu.mjs';
import { lireFiches, urlFiche, piecesAlim, chiffresSansEtiquette, nominauxPiece, nominauxDeValeur } from '../../lib/fiches.mjs';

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

export default function controleFiches({ modele, RACINE, SITE, err, info }) {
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
        if (!v.generique.includes(`(`) || !v.generique.includes(piece.tol.texte)) err(`${ou} (${pid}) : la tolérance « ${piece.tol.texte} » manque, entre parenthèses, dans le texte générique`);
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
  const commun = modele.commun.sections.find((s) => /^8\./.test(s.titre));
  const blocRegle = commun?.md.split(/\n\n+/).find((b) => /^\*\*Règle\.\*\*/.test(b.trim()));
  if (!blocRegle) err('guide commun : avertissement « Règle. » de la section 8 introuvable (fiches des pièces d’alimentation)');
  const regle = blocRegle ? normaliser(texteBrut(marquer(blocRegle))) : '';
  const lienRegle = commun ? `href="/guide/commun/#${commun.id}"` : null;

  for (const p of modele.profils) {
    const alims = piecesAlim(p);
    const indexProfil = join(SITE, 'piece', p.id, 'index.html');
    if (!existsSync(indexProfil)) err(`/piece/${p.id}/ absente`);
    // Accroche du mode Souder : d.pieces[ref].f
    const souder = join(SITE, 'souder', p.id, 'index.html');
    let donnees = null;
    if (existsSync(souder)) {
      const m = readFileSync(souder, 'utf8').match(/<script type="application\/json" id="donnees-souder">([\s\S]*?)<\/script>/);
      if (m) donnees = JSON.parse(m[1]);
    }
    for (const ref of Object.keys(p.pieces)) {
      if (!couvert.has(`${p.id}/${ref}`)) continue;
      const url = urlFiche(p.id, ref);
      const page = join(SITE, url, 'index.html');
      if (!existsSync(page)) { err(`${url} : page de fiche absente`); continue; }
      const html = readFileSync(page, 'utf8');
      if (/\[RELIRE/.test(html)) err(`${url} : marque [RELIRE…] dans la page`);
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
