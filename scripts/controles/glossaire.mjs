// Contrôles du glossaire (chargé par scripts/verifier.mjs).
// Bloquants (err) :
//  - fichiers YAML valides, ids uniques, champs connus, « court » présent, renvois qui existent (lib/glossaire.mjs) ;
//  - aucune marque [RELIRE…], aucun chiffre électrique sans étiquette (même règle que les fiches), aucune erreur connue ;
//  - la page /glossaire/ porte toutes les entrées ; /glossaire.json aussi, avec le même contenu de définition ;
//  - chaque lien de glossaire d'une page du site (data-gl) vise une entrée qui existe, et porte une adresse de repli (href) ;
//  - la sécurité n'est jamais modifiée par un lien : le contrôle des avertissements (verifier.mjs, §6) passe sur les pages liées ;
//  - l'index des références est complet (une ligne par référence des données de la carte).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lireGlossaire, LIEN_EXPLICITE } from '../../lib/glossaire.mjs';
import { chiffresSansEtiquette, grandeurs, nominauxDeValeur } from '../../lib/fiches.mjs';

const INTERDITS = [
  [/RMS \(non employé\)/, 'mention « RMS (non employé) » (résiduelle, à ne pas intégrer)'],
  [/\b150 m²|\b700 élèves|\b900 élèves|45 bd Ziraoui/i, 'chiffre ou adresse du projet à ne pas employer (voir la fiche canonique n³)'],
  [/\[RELIRE/, 'marque [RELIRE…]'],
];

function pages(dossier) {
  const out = [];
  for (const n of readdirSync(dossier)) {
    const f = join(dossier, n);
    if (statSync(f).isDirectory()) out.push(...pages(f));
    else if (f.endsWith('.html')) out.push(f);
  }
  return out;
}

export default function controleGlossaire({ modele, SITE, err, avert, info }) {
  const { entrees, problemes } = lireGlossaire();
  for (const p of problemes) err(`glossaire : ${p}`);

  // Valeurs nominales de toutes les pièces de la carte (fiche technique, donc admises sans étiquette).
  const nominauxCarte = [];
  for (const p of modele.profils) for (const x of Object.values(p.pieces)) nominauxCarte.push(...nominauxDeValeur(x.valeur, x.ref));

  let sansPourquoi = 0;
  for (const e of entrees) {
    const ou = `data/glossaire/${e.rubrique}.yml ${e.id}`;
    const nominaux = [...nominauxCarte, ...(e.nominal || []).flatMap((t) => grandeurs(t))];
    for (const champ of ['court', 'pourquoi', 'plus', 'confondre', 'source']) {
      const t = e[champ] || '';
      for (const [re, msg] of INTERDITS) if (re.test(t)) err(`${ou} : ${msg} dans « ${champ} »`);
      for (const f of chiffresSansEtiquette(t.replace(LIEN_EXPLICITE, '$2$1'), nominaux)) {
        err(`${ou} : chiffre sans étiquette « ${f.brut} » dans « ${champ} » : ${f.phrase.slice(0, 100)}`);
      }
    }
    // Les définitions des rubriques « preuves » et « notations » se suffisent : pas de « pourquoi » exigé.
    if (e.prio === 1 && !e.pourquoi && !e.plus && !['preuves', 'notations'].includes(e.rubrique)) sansPourquoi += 1;
  }
  const parPrio = [1, 2, 3].map((n) => entrees.filter((e) => e.prio === n).length);
  info(`glossaire : ${entrees.length} termes (priorité 1 : ${parPrio[0]}, 2 : ${parPrio[1]}, 3 : ${parPrio[2]}), ${entrees.filter((e) => e.lier.length).length} liés automatiquement dans les textes`);
  if (sansPourquoi) avert(`glossaire : ${sansPourquoi} terme(s) de priorité 1 sans « pourquoi ça compte »`);

  if (!existsSync(SITE)) return;
  const page = join(SITE, 'glossaire', 'index.html');
  const json = join(SITE, 'glossaire.json');
  if (!existsSync(page)) { err('/glossaire/ absente du site construit'); return; }
  if (!existsSync(json)) { err('/glossaire.json absent du site construit'); return; }
  const html = readFileSync(page, 'utf8');
  let donnees;
  try { donnees = JSON.parse(readFileSync(json, 'utf8')); } catch (e) { err(`/glossaire.json illisible : ${e.message}`); return; }
  for (const e of entrees) {
    if (!html.includes(`id="${e.id}"`)) err(`/glossaire/ : entrée « ${e.id} » absente de la page`);
    if (!donnees[e.id]) err(`/glossaire.json : entrée « ${e.id} » absente`);
    else if (!donnees[e.id].c) err(`/glossaire.json : « ${e.id} » sans définition courte`);
  }
  for (const id of Object.keys(donnees)) if (!entrees.some((e) => e.id === id)) err(`/glossaire.json : entrée « ${id} » inconnue des fichiers YAML`);

  // Index des références : une ligne par référence de la carte.
  const refs = new Set(modele.profils.flatMap((p) => Object.keys(p.pieces)));
  for (const r of refs) if (!html.includes(`<th scope="row">${r}</th>`)) err(`/glossaire/ : référence ${r} absente de l'index`);

  // Liens posés dans les pages.
  const ids = new Set(entrees.map((e) => e.id));
  let nLiens = 0;
  for (const f of pages(SITE)) {
    const h = readFileSync(f, 'utf8');
    for (const m of h.matchAll(/<a class="gl"([^>]*)>/g)) {
      nLiens += 1;
      const id = (m[1].match(/data-gl="([^"]+)"/) || [])[1];
      const href = (m[1].match(/href="([^"]+)"/) || [])[1];
      const ici = f.replace(SITE, '');
      if (!id || !ids.has(id)) err(`${ici} : lien de glossaire vers « ${id} » qui n'existe pas`);
      if (href !== `/glossaire/#${id}`) err(`${ici} : lien de glossaire « ${id} » sans adresse de repli /glossaire/#${id}`);
    }
  }
  info(`glossaire : ${nLiens} liens de définition posés dans les pages du site`);
}
