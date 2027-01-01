// Modèle des guides : fusionne source/n3u/<profil>/etapes.json (pièces, étapes, images ; généré
// par n3_firmwires), data/guides/<id>.md (textes), data/profils.yml (liste des profils, choix
// d'entrée) et data/a-trancher.yml (points ouverts).
// Pièces, étapes, lots, contrôles C1 à C9 et points ouverts du site, du PDF et des contrôles de la
// CI viennent d'ici. Trois lectures restent à part, chacune dans son fichier : les fiches pièces
// (lib/fiches.mjs), le glossaire (lib/glossaire.mjs) et le modèle 3D (lib/explorer.mjs).
// La liste des profils a une seule source : les clés de data/profils.yml (hors « commun »).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { tolerance, veutUnPourcent, bagues1pc, alternatives, valeurLisible } from './tolerances.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENTREES = ['J1', 'J2'];
const STATUTS = ['a-trancher', 'a-verifier', 'decide'];
const CHAMPS_PROFIL = ['nom', 'court', 'couleur', 'resume', 'entree'];
const CHAMPS_POINT = ['id', 'profils', 'refs', 'question', 'statut', 'decision', 'decide_le', 'decide_par', 'provisoire', 'bloque_mise_sous_tension'];

const lire = (rel) => fs.readFileSync(path.join(RACINE, rel), 'utf8');
const estObjet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const estTexte = (x) => typeof x === 'string' && x.trim() !== '';
const listeDeTextes = (x) => Array.isArray(x) && x.every(estTexte);

/**
 * Forme de data/profils.yml : liste de problèmes, vide si tout va bien.
 * Chaque clé est un guide : « commun », puis un profil par clé.
 */
export function controlerProfils(reglages) {
  const pb = [];
  if (!estObjet(reglages)) return ['le fichier doit être une liste de guides « identifiant: { nom, resume… } »'];
  if (!estObjet(reglages.commun)) pb.push('la clé « commun » (guide commun) est absente');
  if (!Object.keys(reglages).some((id) => id !== 'commun')) pb.push('aucun profil (il faut au moins une clé en plus de « commun »)');
  for (const [id, r] of Object.entries(reglages)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) pb.push(`« ${id} » : un identifiant s'écrit en minuscules, chiffres et tirets (il sert d'adresse)`);
    if (!estObjet(r)) { pb.push(`« ${id} » : réglages absents (il faut au moins « nom » et « resume »)`); continue; }
    for (const champ of ['nom', 'resume']) if (!estTexte(r[champ])) pb.push(`« ${id} » : champ « ${champ} » absent ou vide`);
    for (const champ of Object.keys(r)) if (!CHAMPS_PROFIL.includes(champ)) pb.push(`« ${id} » : champ inconnu « ${champ} » (champs connus : ${CHAMPS_PROFIL.join(', ')})`);
    if (r.entree === undefined) continue;
    const e = r.entree;
    if (id === 'commun') pb.push('« commun » : le guide commun n\'a pas de choix d\'entrée (« entree »)');
    if (!estObjet(e) || !estTexte(e.question) || !Array.isArray(e.options) || !e.options.length) { pb.push(`« ${id} » : « entree » demande une « question » et une liste « options »`); continue; }
    const refsOk = (l) => Array.isArray(l) && l.every((x) => ENTREES.includes(x));
    if (!refsOk(e.defaut_alim)) pb.push(`« ${id} » : « entree.defaut_alim » doit être une liste prise dans ${ENTREES.join(', ')}`);
    const vus = new Set();
    e.options.forEach((o, i) => {
      const ou = `« ${id} » : option ${i + 1} de « entree »`;
      if (!estObjet(o) || !estTexte(o.id) || !estTexte(o.libelle)) { pb.push(`${ou} : il faut « id » et « libelle »`); return; }
      if (vus.has(o.id)) pb.push(`${ou} : identifiant « ${o.id} » déjà pris`);
      vus.add(o.id);
      if (!refsOk(o.alim)) pb.push(`${ou} (« ${o.id} ») : « alim » doit être une liste prise dans ${ENTREES.join(', ')} (vide si aucune)`);
    });
  }
  return pb;
}

/**
 * Forme de data/a-trancher.yml. « refsParProfil » : { profil: [références posées] }.
 * Rend { erreurs, avertissements } : une erreur arrête la construction du site ; un avertissement
 * signale un point non décidé que le site n'affiche nulle part.
 */
export function controlerPoints(points, refsParProfil) {
  const erreurs = [];
  const avertissements = [];
  if (!Array.isArray(points)) return { erreurs: ['le fichier doit être une liste de points (« - id: … »)'], avertissements };
  const profilsConnus = Object.keys(refsParProfil);
  const vus = new Set();
  points.forEach((p, i) => {
    if (!estObjet(p) || !estTexte(p.id)) { erreurs.push(`point n° ${i + 1} : champ « id » absent`); return; }
    const ou = `point « ${p.id} »`;
    if (vus.has(p.id)) erreurs.push(`${ou} : identifiant déjà pris par un autre point`);
    vus.add(p.id);
    for (const champ of Object.keys(p)) if (!CHAMPS_POINT.includes(champ)) erreurs.push(`${ou} : champ inconnu « ${champ} » (champs connus : ${CHAMPS_POINT.join(', ')})`);
    if (!estTexte(p.question)) erreurs.push(`${ou} : champ « question » absent ou vide`);
    if (!STATUTS.includes(p.statut)) erreurs.push(`${ou} : statut « ${p.statut ?? ''} » inconnu (statuts connus : ${STATUTS.join(', ')})`);
    if (p.statut === 'decide' && !estTexte(p.decision)) erreurs.push(`${ou} : un point décidé garde sa « decision »`);
    if (p.bloque_mise_sous_tension !== undefined && typeof p.bloque_mise_sous_tension !== 'boolean') erreurs.push(`${ou} : « bloque_mise_sous_tension » vaut true ou false`);
    const profilsOk = listeDeTextes(p.profils) && p.profils.length > 0;
    if (!profilsOk) erreurs.push(`${ou} : « profils » doit être une liste non vide (profils connus : ${profilsConnus.join(', ')})`);
    else for (const id of p.profils) if (!profilsConnus.includes(id)) erreurs.push(`${ou} : profil inconnu « ${id} » (profils connus : ${profilsConnus.join(', ')})`);
    const refsOk = Array.isArray(p.refs) && p.refs.every(estTexte);
    if (!refsOk) erreurs.push(`${ou} : « refs » doit être une liste de références (vide si aucune : « refs: [] »)`);
    if (!profilsOk || !refsOk) return;
    const profils = p.profils.filter((id) => profilsConnus.includes(id));
    for (const r of p.refs) {
      if (!profils.some((id) => refsParProfil[id].includes(r))) erreurs.push(`${ou} : la référence ${r} n'est posée sur aucun de ses profils (${p.profils.join(', ')})`);
    }
    if (p.statut === 'decide' || !STATUTS.includes(p.statut)) return;
    // Un point non décidé s'affiche à côté de ses pièces (mode Souder) ; s'il bloque la mise sous
    // tension, il s'affiche aussi dans le verrou. Sans référence posée et sans blocage : nulle part.
    if (p.bloque_mise_sous_tension === true) return;
    if (!p.refs.length) avertissements.push(`${ou} : pas encore décidé et sans référence (« refs: [] ») : le site ne l'affiche nulle part`);
    else {
      const sans = profils.filter((id) => !p.refs.some((r) => refsParProfil[id].includes(r)));
      if (sans.length) avertissements.push(`${ou} : pas encore décidé, mais aucune de ses références n'est posée sur ${sans.join(', ')} : il n'y est pas affiché`);
    }
  });
  return { erreurs, avertissements };
}

function yamlDe(rel) {
  try {
    return yaml.load(lire(rel));
  } catch (e) {
    throw new Error(`${rel} : fichier illisible (${e.reason || e.message})`);
  }
}

/** Réglages de data/profils.yml, contrôlés : une faute de forme arrête tout, avec un message clair. */
function lireReglages() {
  const reglages = yamlDe('data/profils.yml');
  const pb = controlerProfils(reglages);
  if (pb.length) throw new Error(`data/profils.yml : ${pb.join(' ; ')}`);
  return reglages;
}

/** Profils de la carte, dans l'ordre de data/profils.yml (la seule liste du dépôt). */
export const PROFILS = Object.keys(lireReglages()).filter((id) => id !== 'commun');
/** Guides publiés : le guide commun, puis un guide par profil. */
export const GUIDES = ['commun', ...PROFILS];

/** « R43 à R47 », « JP13, JP14 », « TP1 à TP4 » → liste de références. */
export function developperRefs(texte) {
  const refs = new Set();
  const plage = /\b([A-Z]{1,3})(\d+)\s*à\s*(?:\1)?(\d+)\b/g;
  let m;
  while ((m = plage.exec(texte))) {
    const [a, b] = [Number(m[2]), Number(m[3])];
    if (b > a && b - a < 50) for (let i = a; i <= b; i++) refs.add(m[1] + i);
  }
  for (const r of texte.match(/\b(?:LED|JP|TP|R|C|D|J|Q|U|H|A)\d+\b/g) || []) refs.add(r);
  return [...refs];
}

/**
 * Références citées dans le texte d'un guide de profil (« R43 à R47 », « C3, C4 », « JP22 »…).
 * « C1 à C9 » désigne aussi les contrôles avant mise sous tension : pour les condensateurs C1 à
 * C9, ni la section « Contrôles… » ni les phrases qui parlent de contrôles ne comptent.
 */
export function refsCitees(sections) {
  const lues = (texte) =>
    [...texte.matchAll(/\b([A-Z]{1,3})(\d+)(?:\s*(?:à|-|–)\s*\1?(\d+))?/g)].flatMap((m) => {
      const a = Number(m[2]);
      const b = m[3] ? Number(m[3]) : a;
      return b >= a && b - a < 40 ? Array.from({ length: b - a + 1 }, (_, i) => `${m[1]}${a + i}`) : [`${m[1]}${a}`];
    });
  const partout = sections.map((s) => s.md).join('\n');
  const horsControles = sections
    .filter((s) => !/^Contrôles/.test(s.titre))
    .flatMap((s) => s.md.split(/(?<=[.!?])\s+|\n/))
    .filter((phrase) => !/contrôle/i.test(phrase))
    .join('\n');
  const estControle = (r) => /^C[1-9]$/.test(r);
  return new Set([...lues(partout).filter((r) => !estControle(r)), ...lues(horsControles).filter(estControle)]);
}

/** Découpe un guide Markdown : en-tête YAML, puis sections de niveau 2. */
export function decouper(texte) {
  // Fins de ligne de Windows (CRLF) et marque d'ordre des octets : même résultat qu'avec « \n ».
  const source = texte.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const m = source.match(/^---\n([\s\S]*?)\n---\n/);
  const entete = m ? yaml.load(m[1]) : {};
  const corps = m ? source.slice(m[0].length) : source;
  const sections = [];
  let cur = null;
  for (const ligne of corps.split('\n')) {
    const h = ligne.match(/^## (.+)$/);
    if (h) {
      cur = { titre: h[1].trim(), lignes: [] };
      sections.push(cur);
    } else if (cur) cur.lignes.push(ligne);
  }
  for (const s of sections) {
    s.md = s.lignes.join('\n').trim();
    delete s.lignes;
    const e = s.titre.match(/^Étape (\d+)\s*:\s*(.+)$/);
    s.etape = e ? Number(e[1]) : null;
    s.titreCourt = e ? e[2].replace(/^./, (c) => c.toUpperCase()) : s.titre;
    s.id = s.etape ? `etape-${s.etape}` : slug(s.titre);
  }
  return { entete, sections };
}

function slug(t) {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/** Tableaux Markdown d'un texte → [{entetes, lignes}] (cellules brutes). */
export function tableaux(md) {
  const out = [];
  const lignes = md.split('\n');
  for (let i = 0; i < lignes.length; i++) {
    if (lignes[i].startsWith('|') && /^\|(\s*-+\s*\|)+\s*$/.test(lignes[i + 1] || '')) {
      const cell = (l) => l.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
      const t = { entetes: cell(lignes[i]), lignes: [] };
      i += 2;
      while (i < lignes.length && lignes[i].startsWith('|')) t.lignes.push(cell(lignes[i++]));
      out.push(t);
    }
  }
  return out;
}

const nettoyer = (t) =>
  t
    .replace(/\[RELIRE[^\]]*\]/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Rôle « en une phrase » de chaque pièce, lu dans les tableaux des étapes du guide. */
function rolesDuGuide(sections) {
  const roles = {};
  for (const s of sections) {
    for (const t of tableaux(s.md)) {
      const iRef = t.entetes.findIndex((h) => /^(Réf|Cavalier)/.test(h));
      const iRole = t.entetes.findIndex((h) => /Rôle|Sert à|Tension mesurée/.test(h));
      if (iRef < 0 || iRole < 0) continue;
      for (const l of t.lignes) {
        for (const r of developperRefs(l[iRef] || '')) {
          if (!roles[r]) roles[r] = nettoyer(l[iRole] || '');
        }
      }
    }
  }
  // Pièces décrites en prose : « **D5 — 1N5822** (…) » ou « ### Q8 — … », puis « Rôle : … ».
  for (const s of sections) {
    let courantes = [];
    for (const bloc of s.md.split(/\n\n+/)) {
      const tete = bloc.match(/^(?:### |\*\*)((?:LED|JP|TP|[RCDJQUA])\d+(?:,\s*(?:LED|JP|TP|[RCDJQUA])\d+)*(?:\s*et\s*(?:LED|JP|TP|[RCDJQUA])\d+)?)\s+—/);
      if (tete) courantes = developperRefs(tete[1]);
      const role = bloc.match(/^Rôle : ([\s\S]+)$/);
      if (role && courantes.length) {
        for (const r of courantes) if (!roles[r]) roles[r] = nettoyer(role[1]);
        courantes = [];
      }
    }
  }
  return roles;
}

/** Section 7 du guide commun (contrôles C1 à C9) : son absence arrête tout, avec un message clair. */
function section7(commun) {
  const s7 = commun.sections.find((s) => /^7\./.test(s.titre));
  if (!s7) throw new Error('data/guides/commun.md : section « ## 7. … » (contrôles C1 à C9) introuvable ; son titre doit commencer par « 7. »');
  return s7;
}

/** Contrôles C1 à C9 du guide commun (section 7), complétés par le tableau du profil. */
function controles(commun, sectionProfil) {
  const s7 = section7(commun);
  const liste = [];
  let groupe = '';
  for (const bloc of s7.md.split(/\n\n+/)) {
    const g = bloc.match(/^### (.+)$/);
    if (g) groupe = g[1];
    const m = bloc.match(/^\*\*(C\d)\. ([^*]+?)\.?\*\*\s*([\s\S]*)$/);
    if (!m) continue;
    const [, id, titre, reste] = m;
    const morceaux = reste.split('☐').map((x) => x.trim());
    const avant = morceaux.shift();
    const cases = morceaux.map((x) => x.replace(/\s+$/, ''));
    liste.push({ id, titre, groupe, intro: avant, cases, propre: null });
  }
  if (sectionProfil) {
    for (const t of tableaux(sectionProfil.md)) {
      if (!/^Contrôle/.test(t.entetes[0])) continue;
      for (const l of t.lignes) {
        const id = (l[0].match(/^(C\d)/) || [])[1];
        const c = liste.find((x) => x.id === id);
        if (c) c.propre = l[1];
      }
    }
  }
  // Les contrôles C1 à C7 se font carte débranchée ; C8 et C9 sont la mise sous tension.
  for (const c of liste) c.sousTension = c.id === 'C8' || c.id === 'C9';
  return liste;
}

function profil(id, donnees, communDecoupe, reglages, points) {
  const { entete, sections } = decouper(lire(`data/guides/${id}.md`));
  const roles = rolesDuGuide(sections);
  const pieces = {};
  for (const p of donnees.pieces) {
    pieces[p.ref] = {
      ref: p.ref,
      etape: p.etape,
      valeur: p.valeur,
      empreinte: p.empreinte,
      role: roles[p.ref] || '',
      roleTechnique: p.role,
      polarise: !!p.polarise,
      sens: p.polarise && p.orientation ? p.orientation.marque || '' : '',
      alim: !!p.touche_alimentation,
      poserAvant: p.poser_avant || [],
      remarque: p.remarque || '',
      // Tolérance (résistances et condensateurs) : classe, plage et bagues viennent des données de la carte.
      classe: p.classe || '',
      plage: p.plage || '',
      plageCondition: p.plage_condition || '',
      plageTag: p.plage_tag || '',
      plageNote: p.plage_note || '',
      bagues: p.bagues || '',
    };
    pieces[p.ref].tol = tolerance(pieces[p.ref]);
    pieces[p.ref].alt = alternatives(pieces[p.ref]);
    pieces[p.ref].valeurLisible = valeurLisible(p.ref, p.valeur);
    pieces[p.ref].bagues1pc = pieces[p.ref].tol && /^R\d/.test(p.ref) && veutUnPourcent(p) ? bagues1pc(p.valeur) : null;
  }
  const reg = reglages[id];
  // Pièces d'alimentation hors entrée (J1/J2 dépendent du choix fait au départ).
  const alimFixe = Object.values(pieces)
    .filter((p) => p.alim && !ENTREES.includes(p.ref))
    .map((p) => p.ref);
  const entree = reg.entree
    ? reg.entree
    : { question: null, defaut_alim: ENTREES.filter((r) => pieces[r]?.alim), options: [] };

  const etapes = donnees.etapes.map((e) => {
    const section = sections.find((s) => s.etape === e.etape);
    // Lots : pièces identiques (même valeur, même empreinte). Une pièce polarisée ou
    // d'alimentation se valide seule ; les autres se valident en un appui par lot.
    const lots = [];
    for (const l of e.lignes) {
      const unitaires = l.refs.filter((r) => pieces[r].polarise || pieces[r].alim || ENTREES.includes(r));
      const groupees = l.refs.filter((r) => !unitaires.includes(r));
      // Texte de tolérance du lot : le même pour toutes ses pièces, sinon vide : chaque pièce affiche alors le sien dans sa ligne.
      const commun = (refs, champ) => {
        const textes = [...new Set(refs.map((r) => champ(pieces[r]) || ''))];
        return textes.length === 1 && textes[0] ? textes[0] : '';
      };
      const tolDe = (refs) => commun(refs, (x) => x.tol?.texte);
      const altDe = (refs) => commun(refs, (x) => x.alt?.texte);
      if (groupees.length) lots.push({ cle: `${e.etape}:${l.valeur}:${l.empreinte}`, valeur: l.valeur, empreinte: l.empreinte, refs: groupees, unitaire: false, tol: tolDe(groupees), alt: altDe(groupees) });
      for (const r of unitaires) lots.push({ cle: `${e.etape}:${r}`, valeur: l.valeur, empreinte: l.empreinte, refs: [r], unitaire: true, tol: tolDe([r]), alt: altDe([r]) });
    }
    return {
      n: e.etape,
      titre: section ? section.titreCourt : e.titre,
      image: e.images?.etape ? path.basename(e.images.etape) : null,
      // Images versionnées mais pas encore affichées (ETAT.md, « Laissé de côté » : à montrer ou à ignorer).
      imageAReprendre: e.images?.a_reprendre ? path.basename(e.images.a_reprendre) : null,
      imagePolarite: e.images?.polarite ? path.basename(e.images.polarite) : null,
      refs: e.refs,
      lots,
      sectionId: section ? section.id : null,
    };
  });

  const sectionControles = sections.find((s) => /^Contrôles/.test(s.titre));
  // Règles à connaître autour des contrôles : paragraphes du guide commun (section 7) et du
  // guide du profil qui ne sont ni un contrôle, ni un tableau, ni une case, ni une image.
  const notes = [];
  const garder = (md, source) => {
    for (const b of md.split(/\n\n+/)) {
      if (/^(\*\*C\d\.|###|\||:::|!\[|- ☐|\[PHOTO|\[IMAGE)/.test(b.trim())) continue;
      if (/^Les contrôles C1 à C9 sont décrits/.test(b)) continue;
      if (/^Olu|^Consigne/.test(b)) continue;
      notes.push({ source, md: b.trim() });
    }
  };
  garder(section7(communDecoupe).md, 'commun');
  if (sectionControles) garder(sectionControles.md, id);
  return {
    id,
    ...reg,
    titre: entete.titre,
    source: entete.source,
    revisionCarte: donnees.revision_carte,
    quantite: donnees.quantite_totale,
    sections,
    etapes,
    pieces,
    alimFixe,
    entree,
    controles: controles(communDecoupe, sectionControles),
    notesControles: notes,
    ouverture: sections.find((s) => /^Ouverture/.test(s.titre)) || null,
    points: points.filter((p) => p.profils.includes(id)),
    nonPoses: donnees.non_poses.map((x) => (typeof x === 'string' ? x : x.ref)),
  };
}

export function charger() {
  const reglages = lireReglages();
  const commun = decouper(lire('data/guides/commun.md'));
  const provenance = JSON.parse(lire('source/n3u/PROVENANCE.json'));
  const donnees = Object.fromEntries(PROFILS.map((id) => [id, JSON.parse(lire(`source/n3u/${id}/etapes.json`))]));
  const points = yamlDe('data/a-trancher.yml');
  const forme = controlerPoints(points, Object.fromEntries(PROFILS.map((id) => [id, donnees[id].pieces.map((x) => x.ref)])));
  if (forme.erreurs.length) throw new Error(`data/a-trancher.yml : ${forme.erreurs.join(' ; ')}`);
  const profils = PROFILS.map((id) => profil(id, donnees[id], commun, reglages, points));
  // Un seul objet pour le guide commun : « commun » et « guides[0] » sont le même (titre, révision, sections).
  const guideCommun = { id: 'commun', ...reglages.commun, titre: commun.entete.titre, source: commun.entete.source, sections: commun.sections };
  return {
    provenance,
    commun: guideCommun,
    profils,
    guides: [guideCommun, ...profils],
    points,
  };
}
