import fs from 'node:fs';
import { charger } from '../../lib/modele.mjs';
import { rendre, rendreLigne } from '../../lib/rendu.mjs';
import { lireFiches, indexer, urlFiche, piecesAlim, phrases } from '../../lib/fiches.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** Hauteur de la vignette d'étape (800 px de large), lue dans l'en-tête du PNG importé. */
function hauteurVignette(profil, image) {
  try {
    const b = fs.readFileSync(new URL(`../../source/n3u/${profil}/${image}`, import.meta.url));
    return Math.round((800 * b.readUInt32BE(20)) / b.readUInt32BE(16));
  } catch {
    return null;
  }
}

/** Avertissement du guide commun (section 8) qui s'applique à toute pièce d'alimentation. */
function regleAlim(commun) {
  const s8 = commun.sections.find((s) => /^8\./.test(s.titre));
  if (!s8) return null;
  const bloc = s8.md.split(/\n\n+/).find((b) => /^\*\*Règle\.\*\*/.test(b.trim()));
  return bloc ? { sectionId: s8.id, titre: s8.titre, md: bloc.trim(), html: rendre(bloc.trim(), null) } : null;
}

/** Encadrés de sécurité de l'ouverture du guide d'un profil (« Sécurité », « Le 230 V… », « Le 12 V… »). */
function securiteProfil(p) {
  const ouv = p.sections.find((s) => /^Ouverture/.test(s.titre));
  if (!ouv) return [];
  const out = [];
  for (const morceau of ouv.md.split(/\n(?=### )/)) {
    const t = morceau.match(/^### (.+)$/m);
    if (!t || !/Sécurité|230 V|12 V/.test(t[1])) continue;
    const md = morceau
      .replace(/^### .+$/m, '')
      .split('\n')
      .filter((l) => !/^\s*!\[/.test(l))
      .join('\n')
      .trim();
    out.push({ titre: t[1].trim(), sectionId: ouv.id, md, html: rendre(md, p.id) });
  }
  return out;
}

// Modèle des guides + HTML des textes + fiches pièces, pour les gabarits.
export default function () {
  const m = charger();
  for (const g of m.guides) {
    for (const s of g.sections) s.html = rendre(s.md, g.id === 'commun' ? null : g.id);
  }
  const { variantes } = lireFiches();
  const index = indexer(variantes);
  const regle = regleAlim(m.commun);
  m.fiches = [];
  m.fichesParProfil = [];

  for (const p of m.profils) {
    const alims = piecesAlim(p);
    // Brochage (pastille → signal) : lu tel quel dans les données importées.
    const brutes = JSON.parse(fs.readFileSync(new URL(`../../source/n3u/${p.id}/etapes.json`, import.meta.url), 'utf8'));
    const netsDe = Object.fromEntries(brutes.pieces.map((y) => [y.ref, y.nets_pastilles || {}]));
    const securite = securiteProfil(p);
    const etapeDe = Object.fromEntries(p.etapes.map((e) => [e.n, e]));
    const fichesProfil = [];
    for (const x of Object.values(p.pieces)) {
      const v = index.get(`${p.id}/${x.ref}`);
      if (!v) continue;
      const e = etapeDe[x.etape];
      const f = {
        profil: p.id,
        profilNom: p.nom,
        ref: x.ref,
        url: urlFiche(p.id, x.ref),
        valeur: x.valeur,
        empreinte: x.empreinte,
        polarise: x.polarise,
        sens: x.sens,
        alim: alims.has(x.ref),
        remarque: x.remarque,
        tol: x.tol,
        alt: x.alt,
        bagues: x.bagues ? x.bagues.replace(/-/g, ', ') : '',
        bagues1pc: x.bagues1pc ? x.bagues1pc.replace(/-/g, ', ') : '',
        roleGuide: x.role,
        etape: e ? { n: e.n, titre: e.titre, image: e.image, hauteur: hauteurVignette(p.id, e.image), sectionId: e.sectionId } : null,
        generique: rendre(v.generique, p.id),
        plusLoin: rendre(v.plus_loin, p.id),
        voir: v.voir
          .filter((r) => p.pieces[r] && index.has(`${p.id}/${r}`))
          .map((r) => ({ ref: r, url: urlFiche(p.id, r), valeur: p.pieces[r].valeur, tol: p.pieces[r].tol })),
        nets: Object.entries(netsDe[x.ref] || {}).map(([pad, net]) => ({ pad, net })),
        regle,
        securite,
        resume: phrases(v.generique)[0] || '',
      };
      fichesProfil.push(f);
      m.fiches.push(f);
    }
    const ordre = (a, b) => (a.etape?.n ?? 99) - (b.etape?.n ?? 99) || a.ref.localeCompare(b.ref, 'fr', { numeric: true });
    fichesProfil.sort(ordre);
    m.fichesParProfil.push({
      id: p.id,
      nom: p.nom,
      etapes: p.etapes.map((e) => ({ n: e.n, titre: e.titre, fiches: fichesProfil.filter((f) => f.etape?.n === e.n) })),
      nonPoses: p.nonPoses,
      total: Object.keys(p.pieces).length,
      avecFiche: fichesProfil.length,
    });
    p.fiches = Object.fromEntries(fichesProfil.map((f) => [f.ref, f]));
  }

  for (const p of m.profils) {
    // Données compactes du mode Souder (lues par Alpine dans la page).
    // f : adresse de la fiche de la pièce quand elle existe (accroche F → H).
    p.souder = {
      id: p.id,
      nom: p.nom,
      quantite: p.quantite,
      etapes: p.etapes.map((e) => ({ n: e.n, titre: e.titre, image: e.image, lots: e.lots })),
      pieces: Object.fromEntries(
        Object.values(p.pieces).map((x) => {
          const fiche = p.fiches[x.ref];
          // Rôle affiché : la phrase du guide ; à défaut, la première phrase de la fiche ;
          // en dernier recours seulement, le rôle technique des données.
          const role = x.role || fiche?.resume || x.roleTechnique;
          const d = { e: x.etape, v: x.valeur, r: rendreLigne(majuscule(role)), p: x.polarise, s: x.sens, a: x.alim };
          if (x.tol) d.t = x.tol.texte;
          if (x.alt) d.al = x.alt.texte;
          if (fiche) d.f = fiche.url;
          return [x.ref, d];
        }),
      ),
      alimFixe: p.alimFixe,
      entree: p.entree,
      controles: p.controles.map((c) => ({
        id: c.id,
        titre: c.titre,
        groupe: c.groupe,
        intro: rendreLigne(c.intro),
        cases: c.cases.map(rendreLigne),
        propre: c.propre ? rendreLigne(c.propre) : '',
        sousTension: c.sousTension,
      })),
      points: p.points.map((x) => ({ ...x, question: rendreLigne(x.question), provisoire: x.provisoire ? rendreLigne(x.provisoire) : '' })),
    };
  }
  return m;
}
