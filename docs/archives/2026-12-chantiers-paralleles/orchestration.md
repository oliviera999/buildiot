> **Document historique (09/12/2026).** Règles du chantier mené en sessions parallèles (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../CLAUDE.md) et [`docs/architecture.md`](../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Orchestration des chantiers parallèles (09/12/2026)

Plusieurs sessions travaillent en même temps sur ce dépôt. Pour qu'aucune n'écrase l'autre, chaque
fichier a **un seul propriétaire**. Toutes les branches partent de `claude/gallant-lovelace-0ozos5`
(socle commun : accroches ci-dessous), et chaque PR vise `main`, en brouillon. Oliv fusionne.

## Qui écrit quoi

| Chantier | Branche | Fichiers qu'il possède (seul à les modifier) |
|---|---|---|
| **H — Habillage « atelier n³ »** | `claude/habillage-atelier` | `src/assets/css/site.css`, `src/assets/css/souder.css`, `src/index.njk`, `src/_includes/base.njk`, `src/souder/profil.njk`, `src/souder/index.njk`, `src/assets/js/souder.js`, `src/assets/js/habillage.js`, `src/imprimer/index.njk`, `src/guide/guide.njk` (habillage écran seulement), `src/assets/img/olu/` (nouvelle pose « montre »), `tests/habillage*.test.mjs` |
| **F — Fiches pièces (J2)** | `claude/j2-fiches` | `data/fiches/**`, `lib/fiches.mjs`, `src/_data/modele.js`, `src/piece/**`, `scripts/controles/fiches.mjs`, `tests/fiches*.test.mjs` |
| **P — Relecture polarité + ordre C8/C9** | `claude/relecture-polarite` | `data/guides/*.md`, `docs/rapports/relecture-polarite.md` |
| **X — Explorer 3D (J3)** | `claude/j3-explorer` | `scripts/importer-n3u.mjs`, `source/n3u/**`, `src/explorer/**`, `src/assets/js/explorer.js`, `src/assets/css/explorer.css`, `src/_data/explorer.js`, `lib/explorer.mjs`, `eleventy.config.js`, `package.json`, `package-lock.json`, `scripts/controles/explorer.mjs`, `tests/explorer*.test.mjs` |
| **C — Comptes ForêtMap (J4)** | buildiot `claude/j4-comptes` + ForetMap (PR séparée) | `src/assets/js/avancement.js`, `src/assets/js/compte.js`, `src/_includes/connexion.njk`, `src/compte/**`, `src/assets/css/compte.css`, `scripts/controles/comptes.mjs`, `tests/comptes*.test.mjs` |
| **G — Glossaire** | `claude/sweet-archimedes-vo5g22` | `data/glossaire/**`, `lib/glossaire.mjs`, `src/glossaire/**`, `src/_data/glossaire.js`, `src/assets/js/glossaire.js`, `src/assets/css/glossaire.css`, `scripts/controles/glossaire.mjs`, `tests/glossaire.test.mjs` ; touche aussi `lib/rendu.mjs` (liens automatiques), `src/_includes/base.njk` (entrée de menu, feuille et script), `scripts/pdf.py` (retire les liens de glossaire des PDF) |
| **Orchestrateur** | `claude/gallant-lovelace-0ozos5` | `docs/briefs/**`, `ETAT.md`, `README.md`, `docs/orchestration.md`, `deploy/.htaccess`, `.github/workflows/**`, `scripts/verifier.mjs`, `lib/modele.mjs`, `lib/rendu.mjs`, `data/profils.yml`, `data/a-trancher.yml` |

Un chantier qui a besoin de changer un fichier qu'il ne possède pas **ne le modifie pas** : il le
note dans son rapport (`docs/rapports/<chantier>.md`, fichier à lui), et l'orchestrateur s'en charge.
Une page nouvelle se lie depuis une page existante uniquement par les accroches ci-dessous.

## Accroches déjà posées dans le socle

- **Contrôles CI** : `scripts/verifier.mjs` charge tout `scripts/controles/*.mjs` (export par
  défaut `({ modele, RACINE, SITE, err, avert, info }) => …`). Ajouter un contrôle = ajouter un fichier.
- **Tests navigateur** : `npm test` lance `tests/*.test.mjs` (node:test + Playwright, après
  `npm run build`). `tests/souder.test.mjs` protège le mode Souder : il doit rester vert partout.
- **Connexion (C)** : `base.njk` inclut `src/_includes/connexion.njk` s'il existe (`ignore missing`).
- **Synchronisation (C)** : `souder.js` écoute l'évènement `avancement:maj` (detail = état complet
  `{v, profil, carte, …, maj}`) et remplace l'état affiché s'il est plus récent. `avancement.js`
  garde son API synchrone (localStorage d'abord) et synchronise en arrière-plan.
- **Fiches (F → H)** : dans les données du mode Souder, `d.pieces[ref].f` est l'adresse de la fiche
  (`/piece/<profil>/<ref>/`) quand elle existe, sinon absent. H affiche un lien « Fiche » si `f` existe ;
  F remplit `f` dans `src/_data/modele.js`.
- **Explorer (X → H)** : H affiche le mode Explorer comme actif si une page d'URL `/explorer/` existe
  dans `collections.all`, sinon « bientôt » sans lien. X crée `/explorer/` ; il ne touche pas au menu.
- **CSP** (`deploy/.htaccess`) : déjà à sa forme finale (`'wasm-unsafe-eval'`, `blob:`, API ForêtMap).

## Règles communes

Celles du cahier des charges et de `README.md` : données de `source/n3u` intactes (sauf réimport
outillé par X), avertissements de sécurité jamais atténués (`verifier` les contrôle mot pour mot),
chaque chiffre avec son étiquette, rien d'inventé sur une pièce physique, aucun secret ni donnée
personnelle, pas de CDN, `n3_firmwires` en lecture seule, PR en brouillon, jamais de push sur `main`
ni `site`. Avant de pousser : `npm run build && npm run pdf && npm run verifier && npm test`.

## Ordre de fusion conseillé

1. P (relecture polarité) · 2. F (fiches) · 3. H (habillage) · 4. X (Explorer) · 5. C côté ForetMap,
puis C côté buildiot. Le socle est inclus dans chaque branche : la première fusionnée l'apporte.
L'orchestrateur vérifie à la fin que chaque PR fusionne sans conflit dans cet ordre.
