// Données de la vue enseignant (/compte/cartes/) : de quoi calculer, pour chaque carte,
// « fait / total » et le verrou de mise sous tension, avec les mêmes règles que le mode Souder
// (souder.js). Rien de personnel : seulement les guides.
const resumer = (p) => ({
  nom: p.nom,
  quantite: p.quantite,
  pieces: Object.keys(p.pieces),
  // Valeur, tolérance et alternatives de chaque pièce : pour la colonne « À reprendre ».
  valeurs: Object.fromEntries(Object.values(p.pieces).map((x) => [x.ref, { v: x.valeurLisible || x.valeur, t: x.tol?.texte || '', tp: !!x.tol?.precis, al: x.alt?.texte || '' }])),
  alimFixe: p.alimFixe,
  entree: {
    defaut_alim: p.entree?.defaut_alim || [],
    options: (p.entree?.options || []).map((o) => ({ id: o.id, alim: o.alim || [] })),
  },
  controles: p.controles.map((c) => ({ id: c.id, n: c.cases.length, sousTension: !!c.sousTension })),
  pointsBloquants: p.points.filter((x) => x.statut !== 'decide' && x.bloque_mise_sous_tension).length,
});

export default {
  eleventyComputed: {
    donneesCartes: (data) => {
      // Eleventy appelle d'abord cette fonction avec des données factices (recherche des
      // dépendances) : on ne calcule que sur le vrai modèle.
      const profils = Array.isArray(data.modele?.profils) ? data.modele.profils : [];
      const complets = profils.filter((p) => p && p.id && p.pieces && p.controles && p.points);
      return { profils: Object.fromEntries(complets.map((p) => [p.id, resumer(p)])) };
    },
  },
};
