import { charger } from '../../lib/modele.mjs';
import { rendre, rendreLigne } from '../../lib/rendu.mjs';

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// Modèle des guides + HTML des textes, pour les gabarits.
export default function () {
  const m = charger();
  for (const g of m.guides) {
    for (const s of g.sections) s.html = rendre(s.md, g.id === 'commun' ? null : g.id);
  }
  for (const p of m.profils) {
    // Données compactes du mode Souder (lues par Alpine dans la page).
    p.souder = {
      id: p.id,
      nom: p.nom,
      quantite: p.quantite,
      etapes: p.etapes.map((e) => ({ n: e.n, titre: e.titre, image: e.image, lots: e.lots })),
      pieces: Object.fromEntries(
        Object.values(p.pieces).map((x) => [
          x.ref,
          { e: x.etape, v: x.valeur, r: rendreLigne(majuscule(x.role || x.roleTechnique)), p: x.polarise, s: x.sens, a: x.alim },
        ]),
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
