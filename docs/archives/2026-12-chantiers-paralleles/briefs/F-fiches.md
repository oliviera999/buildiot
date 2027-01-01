> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Chantier F — Fiches pièces, deux niveaux (jalon J2)

Branche à pousser : `claude/j2-fiches`. Fichiers à toi : `data/fiches/**`, `lib/fiches.mjs`, `src/_data/modele.js`, `src/piece/**`, `scripts/controles/fiches.mjs`, `tests/fiches*.test.mjs`, `docs/rapports/fiches.md`.

## Ce qu'Oliv a décidé

Toutes les pièces posées des quatre profils ont une fiche **par référence** (R12, D5, Q7…, pas par type). Chaque fiche a deux niveaux :
1. **un texte générique**, court, pour un élève de lycée ;
2. **« Pour aller plus loin »**, qui détaille vraiment le rôle de *cette* pièce dans *cette* carte (à quoi elle est reliée, ce qui arriverait sans elle, pourquoi cette valeur).

Les valeurs et le brochage ne changent pas. Firmwares et brochage : inchangés.

## Sources (rien d'inventé)

- Le rôle donné par le guide : `lib/modele.mjs` → `profil.pieces[ref].role`, issu des tableaux et de la prose de `data/guides/*.md`.
- `source/n3u/<profil>/etapes.json` : `role` technique, valeur, empreinte, `nets_pastilles`, polarité, `touche_alimentation`, remarque.
- Le reste de la carte en lecture seule dans `n3_firmwires` (`hardware/n3-universal/` : générateur, `ALIMENTATION.md`, simulations ; ajoute le dépôt avec `add_repo` en accès `read`).
- Les connaissances générales sur un type de composant (ce que fait une diode Schottky) sont permises.
- **Tout chiffre propre à la carte porte son étiquette** : [mesuré], [simulé], [estimé], [calculé] ou [à vérifier], comme dans les guides. Une valeur nominale de pièce (« 10 kΩ ») n'a pas besoin d'étiquette.
- Ce que tu ne peux pas établir s'écrit `[à vérifier]`, jamais deviné.
- Une pièce d'alimentation ou du 230 V garde les avertissements du guide, mot pour mot.

## Organisation (contrôle de coût et de qualité)

1. Toi, tu écris le schéma et le gabarit, puis tu rédiges toi-même 3 fiches modèles (une résistance, une diode, un transistor).
2. La rédaction des autres fiches part en lots par famille (résistances, condensateurs, diodes et LED, transistors et régulateurs, connecteurs, borniers et cavaliers, divers). Chaque lot va à un sous-agent `Agent`, avec `model: "sonnet"`, `effort: "medium"`, et le brief complet : sources, règles, fiches modèles.
3. Une **relecture indépendante** se fait ensuite par un autre sous-agent qui n'a rien écrit, avec `model: "opus"` et `effort: "high"`. Il relit en lecture seule : exactitude électronique, étiquettes, rien d'inventé, niveau de langue, avertissements intacts. Il rend une liste de corrections, que tu appliques.

Le schéma est ton choix et doit être documenté. Par exemple : `data/fiches/<profil>.yml` ou un fichier par famille, avec `generique` et `plus_loin` en Markdown court, plus les renvois. Une pièce présente dans plusieurs profils avec le même rôle peut partager son texte, mais **la fiche reste par référence et par profil**, car le rôle peut différer selon le profil.

## Site

- Une page par fiche, `/piece/<profil>/<ref>/`, dans la charte existante. Contenu :
  - en tête : la référence, la valeur, l'étape et les étiquettes « polarisée », « alimentation » ;
  - le texte générique, puis « Pour aller plus loin » dans un `<details>` ;
  - la pastille de l'image d'étape (lien vers l'étape du guide) ;
  - le retour vers le mode Souder.
- Une page d'index par profil, `/piece/<profil>/`.
- **Accroche vers le mode Souder** : dans `src/_data/modele.js`, ajoute `f: '/piece/<profil>/<ref>/'` dans `p.souder.pieces[ref]` quand la fiche existe. Le chantier « habillage » affiche le lien. Toi, **ne touche pas** `src/souder/profil.njk`.
- Les rôles « repris des données » pour A1, H1 à H7 et J2 (avertissements actuels de `verifier`) doivent disparaître : ces pièces ont maintenant une fiche.
- Les pièces non posées (`non_poses`) : pas de fiche, ou une mention « non posée sur ce profil ».

## Contrôles (`scripts/controles/fiches.mjs`, bloquants)

- Chaque pièce posée de chaque profil a une fiche avec ses deux niveaux non vides. Aucune fiche orpheline (référence inexistante).
- Aucun nombre suivi d'une unité électrique dans les champs des fiches sans étiquette proche, sauf la valeur nominale de la pièce elle-même. Écris une règle raisonnable et documente-la.
- Aucune marque `[RELIRE` dans les pages de fiches.
- Chaque fiche d'une pièce d'alimentation renvoie à l'avertissement du guide.

Tests navigateur : une fiche s'affiche, son « Pour aller plus loin » se déplie, les liens internes sont valides.

Le PDF des guides ne change pas (même nombre de pages) : les fiches restent hors PDF dans ce chantier.
