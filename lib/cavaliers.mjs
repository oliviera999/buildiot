// Cavaliers de la carte, profil par profil : où est chaque embase, dans quelle position se met le
// capuchon, à quoi il sert. Rien n'est écrit à la main ici :
//  - les embases posées, leur nombre de broches et leur rôle viennent de etapes.json (pieces) ;
//  - les capuchons posés et leur position viennent de etapes.json (étape 8, « cavaliers ») ;
//  - les textes (position, pourquoi, rôle) viennent du guide du profil (data/guides/<profil>.md) ;
//  - la place de chaque pièce vient de boites.json, le contour de la carte et la broche 1 de
//    chaque embase viennent de l'en-tête du modèle 3D (GLB) : l'origine d'une embase y est sa broche 1.
// Le calcul (cavaliers, cavaliersDuProfil) est fait de fonctions pures, qui reçoivent des objets déjà lus ;
// seule lireSources() ouvre des fichiers.
import fs from 'node:fs';
import path from 'node:path';
import { developperRefs, tableaux } from './modele.mjs';
import { lireEnteteGlb } from './explorer.mjs';

const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const estJP = (ref) => /^JP\d+$/.test(ref);
const numero = (ref) => Number(ref.replace(/\D+/g, ''));
const parNumero = (a, b) => numero(a) - numero(b);
const arrondi = (v) => Math.round(v * 100) / 100;

/** Marge autour de la carte sur le plan, en millimètres. */
const MARGE = 3;
/** Sur le plan, une embase de cavalier est dessinée un peu plus grande que nature, pour rester lisible. */
export const GROSSISSEMENT = 1.5;
/** Hauteur des lettres du plan, en millimètres de carte. */
const LETTRE = 3.4;
const LETTRE_PIECE = 3;
/** Largeur moyenne d'une lettre grasse, en part de sa hauteur (estimation pour placer les étiquettes). */
const CHASSE = 0.62;
/** Demi-côté maximal de la zone à toucher d'un cavalier, en millimètres de carte. */
const DEMI_CIBLE_MAX = 8;

/**
 * Ce que dit un texte de position du guide : la paire de broches (« 2-3 »), ou « sans cavalier ».
 * Sur une embase à 2 broches, « fermé » ou « posé » veut dire 1-2.
 */
export function lirePosition(texte, broches = 3) {
  const t = String(texte || '').replace(/\*\*/g, '');
  const m = t.match(/(?<![\d-])([1-3])-([1-3])(?![\d-])/);
  const sans = /\b(?:sans|aucun) cavalier\b/i.test(t);
  let paire = m ? `${m[1]}-${m[2]}` : null;
  if (!paire && !sans && broches === 2 && /(?<!\p{L})(?:fermés?|posés?)(?!\p{L})/iu.test(t)) paire = '1-2';
  return { paire, sans };
}

/** Lignes d'un tableau « Cavalier | Position… » d'un texte de guide : une entrée par référence. */
function lignesCavaliers(md, avecPourquoi) {
  const out = new Map();
  for (const t of tableaux(md || '')) {
    const iPos = t.entetes.findIndex((h) => /^Position/.test(h));
    const iPourquoi = t.entetes.findIndex((h) => /^Pourquoi/.test(h));
    if (!/^Cavalier/.test(t.entetes[0]) || iPos < 0 || (avecPourquoi && iPourquoi < 0)) continue;
    for (const l of t.lignes) {
      const refs = developperRefs(l[0] || '').filter(estJP).sort(parNumero);
      for (const r of refs) {
        if (!out.has(r)) out.set(r, { refs, position: l[iPos] || '', pourquoi: iPourquoi >= 0 ? l[iPourquoi] || '' : '' });
      }
    }
  }
  return out;
}

/** Sous-partie « ### … » d'une section de guide : son titre, le texte avant son tableau et le texte après. */
function sousPartie(md, motif) {
  const bloc = String(md || '').split(/\n(?=### )/).find((b) => motif.test(b.split('\n')[0]));
  if (!bloc) return null;
  const lignes = bloc.split('\n');
  const titre = lignes.shift().replace(/^### /, '').trim();
  const debut = lignes.findIndex((l) => l.startsWith('|'));
  const fin = lignes.findLastIndex((l) => l.startsWith('|'));
  return {
    titre,
    intro: (debut < 0 ? lignes : lignes.slice(0, debut)).join('\n').trim(),
    notes: debut < 0 ? '' : lignes.slice(fin + 1).join('\n').trim(),
  };
}

/** Titre de la sous-partie d'une section qui parle d'une référence dans son titre (« La source et JP22 »). */
function titreQuiCite(md, ref) {
  const titres = String(md || '').split('\n').filter((l) => l.startsWith('### ')).map((l) => l.slice(4).trim());
  return titres.find((t) => new RegExp(`\\b${ref}\\b`).test(t)) || '';
}

// ---------- Modèle 3D (en-tête du GLB) ----------

const DIVISEUR = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/**
 * Contour de la carte, en mètres dans le repère du modèle : union des nœuds sans nom de pièce
 * (le circuit imprimé lui-même). Lu dans les bornes des accesseurs, sans rien décoder.
 * Renvoie { min: [x, y, z], max: [x, y, z] } ou null.
 */
export function contourCarte(entete) {
  const racine = entete?.nodes?.[entete.scenes?.[entete.scene || 0]?.nodes?.[0]];
  if (!racine?.children) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const i of racine.children) {
    const n = entete.nodes[i];
    if ((n.name && !n.name.startsWith('=>')) || n.mesh === undefined || n.rotation) continue;
    const s = n.scale || [1, 1, 1];
    const t = n.translation || [0, 0, 0];
    for (const prim of entete.meshes[n.mesh].primitives) {
      const a = entete.accessors[prim.attributes.POSITION];
      if (!a?.min || !a?.max) continue;
      const d = a.normalized ? DIVISEUR[a.componentType] || 1 : 1;
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], (a.min[k] / d) * s[k] + t[k]);
        max[k] = Math.max(max[k], (a.max[k] / d) * s[k] + t[k]);
      }
    }
  }
  return min.every(Number.isFinite) ? { min, max } : null;
}

/** Origine de chaque pièce nommée du modèle (mètres). Pour une barrette, c'est sa broche 1. */
export function originesPieces(entete) {
  const out = {};
  const racine = entete?.nodes?.[entete.scenes?.[entete.scene || 0]?.nodes?.[0]];
  for (const i of racine?.children || []) {
    const n = entete.nodes[i];
    if (n.name && !n.name.startsWith('=>') && n.translation && !(n.name in out)) out[n.name] = n.translation;
  }
  return out;
}

// ---------- Plan ----------

const coupe = (a, b) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const enfle = (r, d) => ({ x: r.x - d, y: r.y - d, l: r.l + 2 * d, h: r.h + 2 * d });

/**
 * Cavaliers d'un profil.
 * @param p        profil du modèle (lib/modele.mjs) : pieces, sections, ouverture, nonPoses
 * @param donnees  contenu de source/n3u/<profil>/etapes.json
 * @param boites   contenu de source/n3u/<profil>/n3u-<profil>.boites.json
 * @param entete   en-tête JSON du GLB du profil (facultatif : sans lui, ni contour exact ni broche 1)
 */
export function cavaliersDuProfil(p, donnees, boites, entete = null) {
  const ecarts = [];
  const ecart = (code, ref, message) => ecarts.push({ code, ref, message });
  const brutes = Object.fromEntries(donnees.pieces.map((x) => [x.ref, x]));
  const poses = (donnees.etapes.find((e) => e.cavaliers) || {}).cavaliers || {};
  const etapeCapuchons = (donnees.etapes.find((e) => e.cavaliers) || {}).etape || null;
  const embases = Object.keys(brutes).filter(estJP).sort(parNumero);

  // Textes du guide : tableau de l'ouverture (position, pourquoi), tableau de l'étape des capuchons.
  const ouverture = lignesCavaliers(p.ouverture?.md, true);
  const sectionCapuchons = p.sections.find((s) => s.etape === etapeCapuchons);
  const etape = lignesCavaliers(sectionCapuchons?.md, false);
  const partie = sousPartie(p.ouverture?.md, /^### Les cavaliers\b/);

  // Repère du plan : millimètres, origine au coin haut gauche de la carte (x vers la droite, z vers le bas).
  const contour = contourCarte(entete);
  const origines = entete ? originesPieces(entete) : {};
  let x0, z0, x1, z1;
  if (contour) {
    [x0, z0, x1, z1] = [contour.min[0], contour.min[2], contour.max[0], contour.max[2]].map((v) => v * 1000);
  } else {
    const b = Object.values(boites);
    x0 = Math.min(...b.map((v) => v.centre[0] - v.taille[0] / 2)) * 1000 - 2;
    x1 = Math.max(...b.map((v) => v.centre[0] + v.taille[0] / 2)) * 1000 + 2;
    z0 = Math.min(...b.map((v) => v.centre[2] - v.taille[2] / 2)) * 1000 - 2;
    z1 = Math.max(...b.map((v) => v.centre[2] + v.taille[2] / 2)) * 1000 + 2;
  }
  const X = (mm) => arrondi(mm - x0 + MARGE);
  const Y = (mm) => arrondi(mm - z0 + MARGE);
  const rect = (b) => ({
    x: X((b.centre[0] - b.taille[0] / 2) * 1000),
    y: Y((b.centre[2] - b.taille[2] / 2) * 1000),
    l: arrondi(b.taille[0] * 1000),
    h: arrondi(b.taille[2] * 1000),
  });
  const carte = { x: MARGE, y: MARGE, l: arrondi(x1 - x0), h: arrondi(z1 - z0), largeur: arrondi(x1 - x0 + 2 * MARGE), hauteur: arrondi(z1 - z0 + 2 * MARGE), exact: !!contour };

  // Pièces posées, en gris : les plus grosses portent leur référence (repères pour se situer).
  const pieces = [];
  for (const ref of Object.keys(p.pieces)) {
    if (estJP(ref) || !boites[ref]) continue;
    const r = rect(boites[ref]);
    const nom = r.h >= LETTRE_PIECE + 0.6 && r.l >= ref.length * LETTRE_PIECE * CHASSE + 1;
    pieces.push({ ref, ...r, nom, tx: arrondi(r.x + r.l / 2), ty: arrondi(r.y + r.h / 2) });
  }
  pieces.sort((a, b) => b.l * b.h - a.l * a.h); // les grandes d'abord : les petites restent visibles par-dessus

  // Embases de cavaliers.
  const liste = [];
  for (const ref of embases) {
    const brute = brutes[ref];
    const broches = Number((brute.empreinte.match(/_1x0?(\d+)_/) || [])[1]) || Object.keys(brute.nets_pastilles || {}).length;
    const pas = Number((brute.empreinte.match(/_P([\d.]+)mm/) || [])[1]) || 2.54;
    const donnee = poses[ref] || null;
    const o = ouverture.get(ref);
    const e = etape.get(ref);
    const lueO = lirePosition(o?.position, broches);
    const lueE = lirePosition(e?.position, broches);

    // Concordance du guide avec la donnée.
    if (!o) ecart('absent-du-guide', ref, `${ref} est posé mais n'a pas de ligne dans le tableau des cavaliers de l'ouverture du guide`);
    for (const [ou, ligne, lue] of [['ouverture', o, lueO], [`étape ${etapeCapuchons}`, e, lueE]]) {
      if (!ligne) continue;
      const texte = ligne.position.replace(/\*\*/g, '');
      if (donnee && lue.paire !== donnee) ecart('position-differente', ref, `${ref} : la donnée dit ${donnee}, le guide (${ou}) écrit « ${texte} »`);
      if (!donnee && lue.paire && !lue.sans) ecart('position-differente', ref, `${ref} : la donnée ne pose pas de capuchon, le guide (${ou}) écrit « ${texte} »`);
    }
    if (donnee && !e) ecart('absent-de-l-etape', ref, `${ref} : capuchon en ${donnee} dans les données, mais absent du tableau de l'étape ${etapeCapuchons} du guide`);

    const etat = donnee ? 'pose' : !o || lueO.sans ? 'libre' : 'a-decider';
    // Texte de position : la ligne du guide qui parle de ce cavalier seul (ouverture, sinon étape des
    // capuchons), sinon la ligne de l'ouverture qui le groupe avec d'autres.
    const seulO = o && o.refs.length === 1;
    const seulE = e && e.refs.length === 1;
    const position = seulO || !seulE ? (o ? o.position : e ? e.position : '') : e.position;
    const renvoi = o && /^voir ci-dessous\.?$/i.test(o.pourquoi.trim());

    const c = {
      ref,
      broches,
      donnee,
      etat,
      position,
      // Texte de la ligne de l'ouverture, telle quelle (au pluriel quand elle groupe plusieurs cavaliers).
      positionOuverture: o ? o.position : '',
      // Quand l'ouverture ne tranche pas (« à décider… »), ce que dit l'étape des capuchons en attendant.
      complement: etat === 'a-decider' && e ? e.position : '',
      pourquoi: renvoi ? '' : o ? o.pourquoi : '',
      renvoi: renvoi ? titreQuiCite(p.ouverture?.md, ref) || p.ouverture?.titre || '' : '',
      groupe: o ? o.refs.filter((r) => r !== ref) : [],
      role: p.pieces[ref]?.role || '',
      roleTechnique: brute.role || '',
      alim: !!brute.touche_alimentation,
      pastilles: brute.nets_pastilles || {},
      plan: null,
    };

    // Place sur le plan.
    const b = boites[ref];
    if (!b) {
      ecart('sans-boite', ref, `${ref} : pas de boîte englobante dans boites.json`);
    } else {
      const axe = b.taille[0] >= b.taille[2] ? 0 : 2; // 0 : barrette couchée (le long de x) ; 2 : debout (le long de z)
      const cx = b.centre[0] * 1000;
      const cz = b.centre[2] * 1000;
      const centre = axe === 0 ? cx : cz;
      // Broche 1 : origine de la pièce dans le modèle 3D, à (broches - 1) / 2 pas du centre.
      let sens = 0;
      const origine = origines[ref];
      if (origine) {
        const d = centre - origine[axe] * 1000;
        const attendu = ((broches - 1) / 2) * pas;
        const travers = Math.abs((axe === 0 ? cz : cx) - origine[axe === 0 ? 2 : 0] * 1000);
        if (Math.abs(Math.abs(d) - attendu) < 0.3 && travers < 0.3) sens = Math.sign(d);
        else ecart('broche-1', ref, `${ref} : l'origine du modèle 3D n'est pas à la place attendue d'une broche 1`);
      }
      const g = GROSSISSEMENT;
      const long = b.taille[axe] * 1000 * g;
      const large = b.taille[axe === 0 ? 2 : 0] * 1000 * g;
      const sym = axe === 0
        ? { x: X(cx) - long / 2, y: Y(cz) - large / 2, l: long, h: large }
        : { x: X(cx) - large / 2, y: Y(cz) - long / 2, l: large, h: long };
      const paire = donnee ? donnee.split('-').map(Number) : [];
      const brochesPlan = [];
      if (sens) {
        for (let n = 1; n <= broches; n++) {
          const d = (n - 1 - (broches - 1) / 2) * pas * g * sens;
          brochesPlan.push({ n, x: arrondi(X(cx) + (axe === 0 ? d : 0)), y: arrondi(Y(cz) + (axe === 0 ? 0 : d)), prise: paire.includes(n) });
        }
      }
      // Capuchon : couvre les deux broches de la donnée.
      let capuchon = null;
      if (donnee && sens) {
        const [a, z] = paire.map((n) => brochesPlan[n - 1]);
        const demi = (pas * g) / 2 + 0.35;
        capuchon = {
          x: arrondi(Math.min(a.x, z.x) - demi),
          y: arrondi(Math.min(a.y, z.y) - demi),
          l: arrondi(Math.abs(a.x - z.x) + 2 * demi),
          h: arrondi(Math.abs(a.y - z.y) + 2 * demi),
        };
      } else if (donnee) {
        capuchon = enfle(sym, 0.35); // sans modèle 3D : embase pleine, la position se lit dans l'étiquette
      }
      // Repère « 1 » au bout de la broche 1 (embases à 3 broches seulement : c'est là que le côté compte).
      let un = null;
      if (sens && broches > 2) {
        const d = (long / 2 + 1.6) * -sens;
        un = { x: arrondi(X(cx) + (axe === 0 ? d : 0)), y: arrondi(Y(cz) + (axe === 0 ? 0 : d)) };
      }
      c.plan = {
        cx: X(cx),
        cy: Y(cz),
        debout: axe === 2,
        sym: { x: arrondi(sym.x), y: arrondi(sym.y), l: arrondi(sym.l), h: arrondi(sym.h) },
        broches: brochesPlan,
        capuchon,
        un,
        texte: donnee ? `${ref} ${donnee}` : etat === 'a-decider' ? `${ref} ?` : ref,
      };
    }
    liste.push(c);
  }

  // Écarts qui ne tiennent pas à une embase posée.
  for (const ref of Object.keys(poses)) if (!brutes[ref]) ecart('capuchon-sans-embase', ref, `${ref} : capuchon dans les données, mais l'embase n'est pas posée sur ce profil`);
  for (const ref of new Set([...ouverture.keys(), ...etape.keys()])) {
    if (!brutes[ref]) ecart('hors-profil', ref, `${ref} est cité dans un tableau de cavaliers du guide, mais son embase n'est pas posée sur ce profil`);
  }

  // Zone à toucher : un carré centré sur l'embase, aussi grand que possible sans mordre sur la voisine.
  const places = liste.filter((c) => c.plan);
  for (const c of places) {
    let proche = Infinity;
    for (const d of places) {
      if (d !== c) proche = Math.min(proche, Math.max(Math.abs(d.plan.cx - c.plan.cx), Math.abs(d.plan.cy - c.plan.cy)));
    }
    const demi = Math.min(DEMI_CIBLE_MAX, proche / 2);
    c.plan.cible = { x: arrondi(c.plan.cx - demi), y: arrondi(c.plan.cy - demi), l: arrondi(2 * demi), h: arrondi(2 * demi) };
  }

  // Étiquettes : dessous, dessus, à droite ou à gauche de l'embase, là où elles gênent le moins.
  const obstacles = places.map((c) => ({ r: enfle(c.plan.capuchon && c.plan.capuchon.l > c.plan.sym.l ? c.plan.capuchon : c.plan.sym, 0.5), poids: 10, de: c.ref }));
  for (const c of places) if (c.plan.un) obstacles.push({ r: { x: c.plan.un.x - 1.2, y: c.plan.un.y - 1.4, l: 2.4, h: 2.8 }, poids: 6, de: c.ref });
  for (const x of pieces) {
    if (x.nom) obstacles.push({ r: { x: x.tx - (x.ref.length * LETTRE_PIECE * CHASSE) / 2, y: x.ty - LETTRE_PIECE / 2, l: x.ref.length * LETTRE_PIECE * CHASSE, h: LETTRE_PIECE }, poids: 3, de: x.ref });
  }
  for (const c of places) {
    const s = c.plan.capuchon ? enfle(c.plan.sym, 0.35) : c.plan.sym;
    const l = c.plan.texte.length * LETTRE * CHASSE;
    const h = LETTRE;
    const jeu = 1;
    const choix = [
      { x: c.plan.cx - l / 2, y: s.y + s.h + jeu, ancre: 'middle' }, // dessous
      { x: c.plan.cx - l / 2, y: s.y - jeu - h, ancre: 'middle' }, // dessus
      { x: s.x + s.l + jeu, y: c.plan.cy - h / 2, ancre: 'start' }, // à droite
      { x: s.x - jeu - l, y: c.plan.cy - h / 2, ancre: 'end' }, // à gauche
    ];
    let meilleur = null;
    for (const [rang, k] of choix.entries()) {
      const r = { x: k.x, y: k.y, l, h };
      let cout = rang * 0.1;
      if (r.x < 0.5 || r.y < 0.5 || r.x + r.l > carte.largeur - 0.5 || r.y + r.h > carte.hauteur - 0.5) cout += 100;
      for (const o of obstacles) if (o.de !== c.ref && coupe(r, o.r)) cout += o.poids;
      if (c.plan.un && coupe(r, { x: c.plan.un.x - 1.2, y: c.plan.un.y - 1.4, l: 2.4, h: 2.8 })) cout += 6;
      if (!meilleur || cout < meilleur.cout) meilleur = { cout, r, ancre: k.ancre };
    }
    obstacles.push({ r: meilleur.r, poids: 10, de: `étiquette ${c.ref}` });
    const r = meilleur.r;
    c.plan.etiquette = {
      x: arrondi(meilleur.ancre === 'middle' ? r.x + r.l / 2 : meilleur.ancre === 'start' ? r.x : r.x + r.l),
      y: arrondi(r.y + r.h * 0.82), // ligne de base du texte
      ancre: meilleur.ancre,
    };
  }

  // Ordre du tableau : celui du guide (les capuchons à poser d'abord), puis les embases qu'il ne cite pas.
  const ordreGuide = [...ouverture.keys()];
  const rang = (ref) => (ordreGuide.includes(ref) ? ordreGuide.indexOf(ref) : 1000 + numero(ref));
  const cavaliers = [...liste].sort((a, b) => rang(a.ref) - rang(b.ref));

  return {
    id: p.id,
    nom: p.nom,
    carte,
    pieces,
    cavaliers,
    // Emplacements JP de la carte qui restent vides sur ce profil (embase non soudée).
    absents: (p.nonPoses || []).filter(estJP).sort(parNumero),
    nbCapuchons: liste.filter((c) => c.etat === 'pose').length,
    nbEmbases: liste.length,
    etapeCapuchons,
    guide: partie || { titre: '', intro: '', notes: '' },
    ecarts,
  };
}

/**
 * Cavaliers de tous les profils.
 * @param modele   modèle du site (lib/modele.mjs, charger())
 * @param sources  { [profil]: { etapes, boites, glb } } : contenus déjà lus ; glb = en-tête JSON (facultatif)
 */
export function cavaliers(modele, sources) {
  const profils = modele.profils.map((p) => cavaliersDuProfil(p, sources[p.id].etapes, sources[p.id].boites, sources[p.id].glb || null));
  // Rappel du guide commun : « Les cavaliers (JP1 à JP22). … » et la règle USB liée à JP22, mot pour mot.
  const blocs = modele.commun.sections.flatMap((s) => s.md.split(/\n\n+/).map((md) => ({ section: s, md })));
  const bloc = (motif) => blocs.find((b) => motif.test(b.md)) || null;
  return { profils, rappel: bloc(/^\*\*Les cavaliers\b/), regleUsb: bloc(/^\*\*Règle USB\.\*\*/) };
}

/** Lit, pour chaque profil, les fichiers dont cavaliers() a besoin : données de la carte, boîtes, en-tête du modèle 3D. */
export function lireSources(profils, racine = RACINE) {
  const out = {};
  for (const id of profils) {
    const dossier = path.join(racine, 'source/n3u', id);
    const glb = path.join(dossier, `n3u-${id}.glb`);
    out[id] = {
      etapes: JSON.parse(fs.readFileSync(path.join(dossier, 'etapes.json'), 'utf8')),
      boites: JSON.parse(fs.readFileSync(path.join(dossier, `n3u-${id}.boites.json`), 'utf8')),
      glb: fs.existsSync(glb) ? lireEnteteGlb(fs.readFileSync(glb)) : null,
    };
  }
  return out;
}
