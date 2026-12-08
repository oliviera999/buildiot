// Compte les touches du mode Souder pour chaque profil, à partir du modèle fusionné.
// Hypothèse : toutes les pièces sont reçues ; une touche par lot groupé, une par pièce
// unitaire (polarisée, alimentation, entrée), une pour « C'est parti », puis les cases
// de contrôle. La reprise après fermeture : 0 touche (dernière carte rouverte seule).
// Usage : node scripts/chrono-souder.mjs
import { charger } from '../lib/modele.mjs';

const { profils } = charger();
const lignes = [];
for (const p of Object.values(profils)) {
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
  const cases = p.controles.reduce((n, c) => n + c.cases.length, 0);
  lignes.push({
    profil: p.id,
    pieces: p.quantite,
    'touches pour poser': poser,
    'dont unitaires': unitaires,
    'pièces par touche (lots)': piecesGroupees && groupes ? (piecesGroupees / groupes).toFixed(1) : '-',
    'départ': 1,
    'cases de contrôle': cases,
    reprise: 0,
  });
}
console.table(lignes);
