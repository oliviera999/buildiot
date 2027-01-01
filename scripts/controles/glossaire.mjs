// Contrôles du glossaire (chargé par scripts/verifier.mjs).
// Bloquants (err) :
//  - fichiers YAML valides, ids uniques, champs connus, « court » présent, renvois qui existent (lib/glossaire.mjs) ;
//  - aucune marque [RELIRE…], aucun chiffre électrique sans étiquette (même règle que les fiches), aucune erreur connue ;
//  - la page /glossaire/ porte toutes les entrées ; /glossaire.json aussi, avec le même contenu de définition ;
//  - chaque lien de glossaire d'une page du site (data-gl) vise une entrée qui existe, et porte une adresse de repli (href),
//    y compris les liens des textes du JSON embarqué de Souder et d'Explorer ;
//  - aucun lien de glossaire dans une <option>, un <select>, un <label>, une <legend>, un <button>, un <summary>,
//    une pastille, ni dans un attribut (un lien y casse la mise en page, le clic ou la page elle-même) ;
//  - la sécurité n'est jamais modifiée par un lien : le contrôle des avertissements (verifier.mjs, §6) passe sur les pages liées ;
//  - l'index des références est complet (une ligne par référence des données de la carte).
// Pour information : nombre de termes qui produisent au moins un lien, formes « lier » qui n'en produisent aucun.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lireGlossaire, LIEN_EXPLICITE } from '../../lib/glossaire.mjs';
import { chiffresSansEtiquette, grandeurs, nominauxDeValeur } from '../../lib/fiches.mjs';

const INTERDITS = [
  [/RMS \(non employé\)/, 'mention « RMS (non employé) » (résiduelle, à ne pas intégrer)'],
  [/\b150 m²|\b700 élèves|\b900 élèves|45 bd Ziraoui/i, 'chiffre ou adresse du projet à ne pas employer (voir la fiche canonique n³)'],
  [/\[RELIRE/, 'marque [RELIRE…]'],
];

// Même découpage que lierTermes (lib/glossaire.mjs) : une balise va jusqu'à son « > » final, guillemets respectés.
const BALISE = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const VIDES = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const SANS_LIEN = new Set(['option', 'select', 'label', 'legend', 'button', 'summary']);
const normalise = (t) => t.replace(/&nbsp;|\u00a0/g, ' ').replace(/’/g, "'").toLowerCase();

/**
 * Liens de glossaire d'une page : [{ id, href, texte, ou }], où « ou » nomme l'endroit interdit qui contient le lien
 * ('' si le lien est bien placé). attributs : nombre de balises dont un attribut contient un lien.
 */
export function liensDePage(h) {
  const liens = [];
  let attributs = 0;
  const pile = [];
  let brut = ''; // dans <script> ou <style> : tout est ignoré jusqu'à la fermeture
  for (const m of h.matchAll(BALISE)) {
    if (m[2] === undefined) continue; // commentaire
    const nom = m[2].toLowerCase();
    if (brut) { if (m[1] && nom === brut) brut = ''; continue; }
    const attrs = m[3];
    if (/<a class="gl"|&lt;a class=&quot;gl&quot;/.test(attrs)) attributs += 1;
    if (m[1]) {
      for (let i = pile.length - 1; i >= 0; i--) if (pile[i].nom === nom) { pile.length = i; break; }
      continue;
    }
    if (nom === 'a' && /^\s+class="gl"/.test(attrs)) {
      const fin = h.indexOf('</a>', m.index);
      const mal = pile.findLast((x) => x.interdit); // le plus proche
      liens.push({
        id: (attrs.match(/data-gl="([^"]+)"/) || [])[1],
        href: (attrs.match(/href="([^"]+)"/) || [])[1],
        texte: h.slice(m.index + m[0].length, fin),
        ou: mal ? mal.interdit : '',
      });
    }
    if (VIDES.has(nom) || attrs.endsWith('/')) continue;
    if (nom === 'script' || nom === 'style') { brut = nom; continue; }
    const classes = ((attrs.match(/(?:^|\s)class="([^"]*)"/) || [])[1] || '').split(/\s+/);
    pile.push({ nom, interdit: SANS_LIEN.has(nom) ? `<${nom}>` : classes.includes('pastille') ? 'une pastille' : '' });
  }
  return { liens, attributs };
}

/** Liens des textes du JSON embarqué (Souder, Explorer) : « < » y est écrit \u003c et les guillemets \". */
export function liensDuJson(h) {
  const liens = [];
  const re = /\\u003ca class=\\"gl\\"((?:[^\\]|\\")*?)>(.*?)\\u003c\/a>/g;
  for (const m of h.matchAll(re)) {
    const attrs = m[1].replace(/\\"/g, '"');
    liens.push({ id: (attrs.match(/data-gl="([^"]+)"/) || [])[1], href: (attrs.match(/href="([^"]+)"/) || [])[1], texte: m[2].replace(/\\"/g, '"'), ou: '' });
  }
  return { liens, attendus: h.split('\\u003ca class=\\"gl\\"').length - 1 };
}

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
  const avecFormes = entrees.filter((e) => e.lier.length);
  info(`glossaire : ${entrees.length} termes (priorité 1 : ${parPrio[0]}, 2 : ${parPrio[1]}, 3 : ${parPrio[2]}), dont ${avecFormes.length} avec des formes à lier dans les textes`);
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

  // Liens posés dans les pages : HTML, puis textes du JSON embarqué (Souder, Explorer).
  const ids = new Set(entrees.map((e) => e.id));
  let nLiens = 0;
  let nJson = 0;
  const rencontrees = new Set(); // « id|forme » de chaque lien posé
  for (const f of pages(SITE)) {
    const h = readFileSync(f, 'utf8');
    const ici = f.replace(SITE, '');
    const statique = liensDePage(h);
    const embarque = liensDuJson(h);
    nLiens += statique.liens.length;
    nJson += embarque.liens.length;
    const nBruts = h.split('<a class="gl"').length - 1;
    if (nBruts !== statique.liens.length + statique.attributs) err(`${ici} : ${nBruts} liens de glossaire dans le HTML, ${statique.liens.length} reconnus (balisage inattendu)`);
    if (embarque.attendus !== embarque.liens.length) err(`${ici} : ${embarque.attendus} liens de glossaire dans le JSON embarqué, ${embarque.liens.length} reconnus (balisage inattendu)`);
    if (statique.attributs) err(`${ici} : ${statique.attributs} lien(s) de glossaire dans un attribut (la balise est cassée)`);
    const malPlaces = new Map();
    for (const l of [...statique.liens, ...embarque.liens]) {
      if (!l.id || !ids.has(l.id)) err(`${ici} : lien de glossaire vers « ${l.id} » qui n'existe pas`);
      if (l.href !== `/glossaire/#${l.id}`) err(`${ici} : lien de glossaire « ${l.id} » sans adresse de repli /glossaire/#${l.id}`);
      if (l.ou) malPlaces.set(l.ou, [...(malPlaces.get(l.ou) || []), l.texte]);
      rencontrees.add(`${l.id}|${normalise(l.texte)}`);
    }
    for (const [ou, mots] of malPlaces) err(`${ici} : ${mots.length} lien(s) de glossaire dans ${ou} (« ${mots.slice(0, 3).join(' », « ')} »)`);
  }
  const produisent = avecFormes.filter((e) => e.lier.some((x) => rencontrees.has(`${e.id}|${normalise(x)}`)));
  info(`glossaire : ${nLiens + nJson} liens de définition posés dans le site (${nLiens} dans les pages, ${nJson} dans les textes de Souder et d'Explorer) ; ${produisent.length} termes sur ${avecFormes.length} produisent au moins un lien`);
  const jamais = avecFormes.flatMap((e) => e.lier.filter((x) => !rencontrees.has(`${e.id}|${normalise(x)}`)).map((x) => `${x} (${e.id})`));
  if (jamais.length) info(`glossaire : ${jamais.length} forme(s) « lier » ne produisent aucun lien (pour information : mot absent des textes, écrit autrement, ou seulement dans un code, un titre, un libellé) : ${jamais.join(' · ')}`);
}
