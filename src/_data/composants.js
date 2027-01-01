import { charger } from '../../lib/modele.mjs';
import { familleDe, FAMILLES, lireFiches, indexer } from '../../lib/fiches.mjs';
import { ohmsDe, faradsDe } from '../../lib/tolerances.mjs';

// Données de la page /composants/ : toutes les pièces posées de chaque profil, avec valeur lisible,
// empreinte, tolérance (précis / tolérant + plage + étiquette de preuve) et alternatives.
// Seuls les champs lus par src/assets/js/composants.js partent au navigateur :
//   ref, f (famille), v (valeur des données : sert de clé au stock), l (valeur lisible), e (empreinte),
//   n (ohms ou farads : tri par valeur), t (texte de tolérance), tp (précis), al (alternatives).
// sansFiche : repères du profil qui n'ont pas de page /piece/<profil>/<repère>/ (la page n'y met pas de lien).
export default function () {
  const m = charger();
  const fiches = indexer(lireFiches().variantes);
  const profils = m.profils.map((p) => ({
    id: p.id,
    nom: p.nom,
    sansFiche: Object.keys(p.pieces).filter((ref) => !fiches.has(`${p.id}/${ref}`)),
    pieces: Object.values(p.pieces).map((x) => {
      const n = /^R\d/.test(x.ref) ? ohmsDe(x.valeur) : /^C\d/.test(x.ref) ? faradsDe(x.valeur) : null;
      return {
        ref: x.ref,
        f: familleDe(x),
        v: x.valeur,
        l: x.valeurLisible,
        e: x.empreinte,
        ...(n != null ? { n } : {}),
        ...(x.tol ? { t: x.tol.texte, tp: x.tol.precis } : {}),
        ...(x.alt ? { al: x.alt.texte } : {}),
      };
    }),
  }));
  return { familles: FAMILLES, profils };
}
