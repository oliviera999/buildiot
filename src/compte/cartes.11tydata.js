// Données de la vue enseignant (/compte/cartes/) : les profils dans la même forme que
// « donnees-souder » (src/_data/modele.js), réduite à ce que lit Avancement.bilan
// (avancement.js) : « fait / total » et le verrou de mise sous tension se calculent donc avec
// la même fonction que dans le mode Souder. Rien de personnel : seulement les guides.
const resumer = (p) => ({
  nom: p.nom,
  quantite: p.quantite,
  etapes: p.etapes.map((e) => ({ n: e.n, lots: e.lots.map((l) => ({ refs: l.refs })) })),
  // Par pièce : valeur (v), tolérance (t, et tp : précis ou non) et alternatives (al), pour la
  // colonne « À reprendre ». Mêmes noms que dans « donnees-souder ».
  pieces: Object.fromEntries(
    Object.values(p.pieces).map((x) => [x.ref, { v: x.valeurLisible || x.valeur, t: x.tol?.texte || '', tp: !!x.tol?.precis, al: x.alt?.texte || '' }]),
  ),
  alimFixe: p.alimFixe,
  entree: {
    defaut_alim: p.entree?.defaut_alim || [],
    options: (p.entree?.options || []).map((o) => ({ id: o.id, alim: o.alim || [] })),
  },
  // cases : seul le nombre de cases compte ici (leur texte reste dans le mode Souder).
  controles: p.controles.map((c) => ({ id: c.id, cases: c.cases.map(() => ''), sousTension: !!c.sousTension })),
  points: p.points.map((x) => ({ id: x.id, statut: x.statut, bloque_mise_sous_tension: !!x.bloque_mise_sous_tension })),
});

export default {
  eleventyComputed: {
    donneesCartes: (data) => {
      // Eleventy appelle d'abord cette fonction avec des données factices (recherche des
      // dépendances) : on ne calcule que sur le vrai modèle.
      const profils = Array.isArray(data.modele?.profils) ? data.modele.profils : [];
      const complets = profils.filter((p) => p && p.id && p.pieces && p.etapes && p.controles && p.points);
      return { profils: Object.fromEntries(complets.map((p) => [p.id, resumer(p)])) };
    },
  },
};
