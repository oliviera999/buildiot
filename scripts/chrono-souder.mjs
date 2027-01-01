// Compte les touches du mode Souder pour chaque profil, à partir du modèle fusionné.
// Hypothèse : toutes les pièces sont reçues. Une touche par lot groupé, une par pièce
// unitaire (polarisée, alimentation, entrée) ; au départ, une touche pour l'entrée (profils
// qui posent la question) et une pour « C'est parti » ; une pour ouvrir les contrôles, puis
// une par case. La reprise après fermeture : 0 touche (la dernière carte se rouvre seule ;
// ce zéro est une règle du site, pas une mesure).
// Usage : node scripts/chrono-souder.mjs
import { charger } from '../lib/modele.mjs';

const { profils } = charger();
const lignes = [];
for (const p of profils) {
  let groupes = 0;
  let unitaires = 0;
  let piecesGroupees = 0;
  for (const e of p.etapes) {
    for (const l of e.lots) {
      if (l.unitaire) unitaires += 1;
      else {
        groupes += 1;
        piecesGroupees += l.refs.length;
      }
    }
  }
  const poser = groupes + unitaires;
  const entree = p.entree.question ? 1 : 0;
  const cases = p.controles.reduce((n, c) => n + c.cases.length, 0);
  lignes.push({
    profil: p.id,
    pieces: p.quantite,
    'touches pour poser': poser,
    'dont unitaires': unitaires,
    'pièces par touche (lots)': piecesGroupees && groupes ? (piecesGroupees / groupes).toFixed(1) : '-',
    'entrée': entree,
    'départ': 1,
    'vers les contrôles': 1,
    'cases de contrôle': cases,
    total: poser + entree + 1 + 1 + cases,
    reprise: 0,
  });
}
console.table(lignes);
