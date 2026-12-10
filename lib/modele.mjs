// Modèle unique des guides : fusionne source/n3u/<profil>/etapes.json (pièces, généré par
// n3_firmwires), data/guides/<profil>.md (textes) et data/*.yml (charte, points ouverts).
// Le site, le PDF et les contrôles de la CI lisent tous ce modèle : aucune donnée recopiée.
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { tolerance, veutUnPourcent, bagues1pc, alternatives, valeurLisible } from './tolerances.mjs';

const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const PROFILS = ['msp1', 'n3pp', 'ffp5cs-230v', 'ffp5cs-12v'];
export const GUIDES = ['commun', ...PROFILS];
const ENTREES = ['J1', 'J2'];

const lire = (rel) => fs.readFileSync(path.join(RACINE, rel), 'utf8');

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

/** Découpe un guide Markdown : en-tête YAML, puis sections de niveau 2. */
export function decouper(source) {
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

export function slug(t) {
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
    .replace(/<br>/g, ' ')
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

/** Contrôles C1 à C9 du guide commun (section 7), complétés par le tableau du profil. */
function controles(commun, sectionProfil) {
  const s7 = commun.sections.find((s) => /^7\./.test(s.titre));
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

function profil(id, communDecoupe, reglages, points) {
  const donnees = JSON.parse(lire(`source/n3u/${id}/etapes.json`));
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
  const reg = reglages[id] || {};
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
      slug: e.slug,
      titre: section ? section.titreCourt : e.titre,
      titreDonnees: e.titre,
      image: e.images?.etape ? path.basename(e.images.etape) : null,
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
  garder(communDecoupe.sections.find((s) => /^7\./.test(s.titre)).md, 'commun');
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
    sectionsEtapes: Object.fromEntries(sections.filter((s) => s.etape).map((s) => [s.etape, s.id])),
    points: points.filter((p) => p.profils.includes(id)),
    nonPoses: donnees.non_poses.map((x) => (typeof x === 'string' ? x : x.ref)),
  };
}

export function charger() {
  const reglages = yaml.load(lire('data/profils.yml'));
  const points = yaml.load(lire('data/a-trancher.yml'));
  const commun = decouper(lire('data/guides/commun.md'));
  const provenance = JSON.parse(lire('source/n3u/PROVENANCE.json'));
  const profils = PROFILS.map((id) => profil(id, commun, reglages, points));
  return {
    provenance,
    commun: { id: 'commun', ...reglages.commun, titre: commun.entete.titre, source: commun.entete.source, sections: commun.sections },
    profils,
    guides: [{ id: 'commun', ...reglages.commun, titre: commun.entete.titre, sections: commun.sections }, ...profils],
    points,
  };
}
