// Contrôles des vues des cavaliers (/cavaliers/), appelés par scripts/verifier.mjs.
//  - chaque embase de cavalier posée (etapes.json) a sa place sur le plan, avec sa broche 1 ;
//  - le guide et les données concordent : la position écrite dans le guide (ouverture, étape des
//    capuchons) est celle de « cavaliers » dans etapes.json (« 2-3 » quand la donnée dit 2-3,
//    « sans cavalier » ou « aucun cavalier » quand elle n'en pose pas), le nombre de broches aussi ;
//    le nombre d'embases annoncé et le renvoi vers la section du guide commun sont relus de même ;
//  - les pages existent ; chaque embase y a sa ligne dans le tableau et son lien sur le plan.
// Un écart entre le guide et les données est un AVERTISSEMENT nommé : il se tranche avec Oliv, il ne
// se corrige ni dans le guide ni dans les données sans lui. Une page ou un plan incomplet est une ERREUR.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cavaliers, lireSources } from '../../lib/cavaliers.mjs';
import { developperRefs, tableaux } from '../../lib/modele.mjs';

/** Codes d'écart de lib/cavaliers.mjs qui empêchent de dessiner un plan juste. */
const BLOQUANTS = new Set(['capuchon-sans-embase', 'sans-boite', 'broche-1']);

export default function ({ modele, RACINE, SITE, err, avert, info }) {
  const ids = modele.profils.map((p) => p.id);
  let donnees;
  try {
    donnees = cavaliers(modele, lireSources(ids, RACINE));
  } catch (e) {
    err(`cavaliers : données illisibles (${e.message})`);
    return;
  }
  if (!donnees.rappel) avert('cavaliers : le paragraphe « Les cavaliers (JP1 à JP22) » du guide commun est introuvable (rappel absent des pages)');
  if (!donnees.regleUsb) avert('cavaliers : la « Règle USB » du guide commun est introuvable (encadré JP22 absent des pages)');

  // Numéro de la section du guide commun qui explique les cavaliers (« 6. Cavaliers, borniers et supports »).
  const sectionCavaliers = Number((donnees.rappel?.section.titre.match(/^(\d+)\./) || [])[1]) || 0;

  for (const p of donnees.profils) {
    const guide = modele.profils.find((x) => x.id === p.id);
    const n0 = p.ecarts.length;
    for (const e of p.ecarts) {
      if (BLOQUANTS.has(e.code)) err(`cavaliers ${p.id} : ${e.message}`);
      else avert(`cavaliers ${p.id} : écart entre le guide et les données (${e.code}) : ${e.message}`);
    }
    if (!p.carte.exact) avert(`cavaliers ${p.id} : contour de la carte introuvable dans le modèle 3D (plan tracé autour des pièces)`);
    let autres = 0;
    for (const c of p.cavaliers) {
      if (!c.plan) continue; // déjà signalé (« sans-boite »)
      if (c.plan.broches.length !== c.broches) err(`cavaliers ${p.id} ${c.ref} : broche 1 inconnue, le plan ne peut pas montrer la position du capuchon`);
      if (!c.position) { avert(`cavaliers ${p.id} ${c.ref} : aucun texte de position dans le guide`); autres++; }
    }

    // Nombre de broches : tableau des embases du guide (« 3 », « 2 chacune ») contre l'empreinte des données.
    for (const s of guide.sections) {
      for (const t of tableaux(s.md)) {
        const iRef = t.entetes.findIndex((h) => /^Réf/.test(h));
        const iBroches = t.entetes.findIndex((h) => /^Broches/.test(h));
        if (iRef < 0 || iBroches < 0) continue;
        for (const l of t.lignes) {
          const n = Number((l[iBroches].match(/\d+/) || [])[0]);
          for (const ref of developperRefs(l[iRef]).filter((r) => /^JP\d+$/.test(r))) {
            const c = p.cavaliers.find((x) => x.ref === ref);
            if (c && n && c.broches !== n) { avert(`cavaliers ${p.id} : écart entre le guide et les données (broches) : ${ref} a ${c.broches} broches dans les données, le guide (${s.titre}) en écrit ${n}`); autres++; }
          }
        }
      }
    }
    // Titre « Embases pour cavaliers (12) » : le nombre annoncé est celui des embases posées.
    // Renvoi « … chaque cavalier avec la section N du Guide commun » : N est la section qui parle des cavaliers.
    for (const s of guide.sections) {
      for (const m of s.md.matchAll(/^### Embases pour cavaliers \((\d+)\)/gm)) {
        if (Number(m[1]) !== p.nbEmbases) { avert(`cavaliers ${p.id} : écart entre le guide et les données (nombre d'embases) : le guide (${s.titre}) annonce ${m[1]} embases, les données en posent ${p.nbEmbases}`); autres++; }
      }
      for (const m of s.md.matchAll(/cavaliers?[^.\n]*?section (\d+) du Guide commun/gi)) {
        if (sectionCavaliers && Number(m[1]) !== sectionCavaliers) {
          avert(`cavaliers ${p.id} : renvoi à revoir dans le guide (${s.titre}) : « ${m[0]} », alors que les cavaliers sont à la section ${sectionCavaliers} du guide commun`);
        }
      }
    }
    // Contrôle C5 du profil : chaque capuchon posé y est cité.
    const c5 = guide.controles.find((c) => c.id === 'C5');
    if (c5?.propre) {
      const cites = new Set(developperRefs(c5.propre));
      const oublies = p.cavaliers.filter((c) => c.etat === 'pose' && !cites.has(c.ref)).map((c) => c.ref);
      if (oublies.length) { avert(`cavaliers ${p.id} : écart entre le guide et les données (C5) : capuchon posé non cité dans le contrôle C5 du guide : ${oublies.join(', ')}`); autres++; }
    }
    info(`cavaliers ${p.id} : ${p.nbEmbases} embases, ${p.nbCapuchons} capuchons${p.ecarts.length === n0 && !n0 && !autres ? ', guide et données concordent' : ''}`);
  }

  // ---------- Site construit ----------
  if (!existsSync(SITE)) return;
  for (const f of ['cavaliers/index.html', 'css/cavaliers.css', 'js/cavaliers.js']) {
    if (!existsSync(join(SITE, f))) err(`cavaliers : /${f} absent du site construit`);
  }
  for (const p of donnees.profils) {
    const f = join(SITE, 'cavaliers', p.id, 'index.html');
    if (!existsSync(f)) { err(`cavaliers : /cavaliers/${p.id}/ absente du site construit`); continue; }
    const html = readFileSync(f, 'utf8');
    const plan = (html.match(/<svg class="cav-svg"[\s\S]*?<\/svg>/) || [''])[0];
    const tableau = (html.match(/<table class="cav-table"[\s\S]*?<\/table>/) || [''])[0];
    if (!plan) err(`cavaliers ${p.id} : plan absent de la page`);
    if (!tableau) err(`cavaliers ${p.id} : tableau absent de la page`);
    for (const c of p.cavaliers) {
      const ligne = (tableau.match(new RegExp(`<tr[^>]*id="cav-${c.ref}"[\\s\\S]*?</tr>`)) || [''])[0];
      const lien = (plan.match(new RegExp(`<a[^>]*id="plan-${c.ref}"[\\s\\S]*?</a>`)) || [''])[0];
      if (!ligne) err(`cavaliers ${p.id} : ${c.ref} n'a pas de ligne dans le tableau de la page`);
      if (!lien) err(`cavaliers ${p.id} : ${c.ref} n'est pas sur le plan de la page`);
      else {
        if (!lien.includes(`href="#cav-${c.ref}"`)) err(`cavaliers ${p.id} : sur le plan, ${c.ref} ne mène pas à sa ligne du tableau`);
        if (lien.includes('class="cav-capuchon"') !== (c.etat === 'pose')) err(`cavaliers ${p.id} : sur le plan, ${c.ref} ${c.etat === 'pose' ? 'devrait porter' : 'ne devrait pas porter'} un capuchon`);
        if (c.donnee && !lien.includes(`>${c.ref} ${c.donnee}<`)) err(`cavaliers ${p.id} : sur le plan, l'étiquette de ${c.ref} ne dit pas ${c.donnee}`);
      }
      if (ligne && c.donnee && !ligne.replace(/<[^>]+>/g, '').includes(c.donnee)) err(`cavaliers ${p.id} : dans le tableau, la ligne de ${c.ref} n'écrit pas ${c.donnee}`);
    }
    const lignes = (tableau.match(/<tr[^>]*id="cav-JP\d+"/g) || []).length;
    const liens = (plan.match(/<a[^>]*id="plan-JP\d+"/g) || []).length;
    if (lignes !== p.nbEmbases || liens !== p.nbEmbases) err(`cavaliers ${p.id} : ${p.nbEmbases} embases posées, ${lignes} lignes au tableau, ${liens} cavaliers sur le plan`);
  }
}
