import { charger } from '../../lib/modele.mjs';
import { familleDe, FAMILLES } from '../../lib/fiches.mjs';

// Données de la page /composants/ : toutes les pièces posées de chaque profil, avec valeur lisible,
// empreinte, tolérance (précis / tolérant + plage + étiquette de preuve) et alternatives.
export default function () {
  const m = charger();
  const profils = m.profils.map((p) => ({
    id: p.id,
    nom: p.nom,
    quantite: p.quantite,
    pieces: Object.values(p.pieces).map((x) => ({
      ref: x.ref,
      f: familleDe(x),
      v: x.valeur,
      l: x.valeurLisible,
      e: x.empreinte,
      ...(x.tol ? { t: x.tol.texte, c: x.tol.classe, tp: x.tol.precis } : {}),
      ...(x.alt ? { al: x.alt.texte } : {}),
    })),
  }));
  return { familles: FAMILLES, profils };
}
