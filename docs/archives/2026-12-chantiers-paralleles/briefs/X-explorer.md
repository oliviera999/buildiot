> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Chantier X — Mode Explorer en 3D (jalon J3)

Branche à pousser : `claude/j3-explorer`. Fichiers à toi : `scripts/importer-n3u.mjs`, `source/n3u/**` (réimport outillé seulement), `src/explorer/**`, `src/assets/js/explorer.js`, `src/assets/css/explorer.css`, `src/_data/explorer.js`, `lib/explorer.mjs`, `eleventy.config.js`, `package.json`, `package-lock.json`, `scripts/controles/explorer.mjs`, `tests/explorer*.test.mjs`, `docs/rapports/explorer.md`.

## Objectif

Le troisième mode du site, **Explorer**, montre la carte n3-universal en 3D pour chaque profil (msp1, n3pp, ffp5cs 230 V, ffp5cs 12 V) :
- on tourne la carte, on zoome ;
- on touche une pièce pour voir sa référence, sa valeur, son rôle (le même que le mode Souder) et son étape ;
- on surligne les pièces d'une étape choisie ;
- on voit les pièces polarisées et les pièces d'alimentation (avec l'éclair et le mot, pas seulement la couleur).

Le mode reste **facultatif** : Souder et Imprimer n'en dépendent pas.

## Données (décisions de J0, voir `docs/plan-j0.md` § 6)

- Les GLB sont produits par `n3_firmwires`, dans `hardware/n3-universal/exports/guide-soudure/<profil>/` (un par profil, environ 8 Mo). Lecture seule : ajoute le dépôt avec `add_repo` en accès `read`, puis clone-le.
- Étends `scripts/importer-n3u.mjs` pour importer les GLB. Garde le même commit source que `source/n3u/PROVENANCE.json` (`cd64d8a…`), ou réimporte au commit courant en le documentant. Les empreintes vont dans `PROVENANCE.json`.
- **Compression meshopt sans simplification** avec glTF Transform. **Ne fusionne pas les nœuds** : chaque référence (R12, D5…) doit rester un nœud nommé. Cible : environ 0,5 Mo transféré par profil `[estimé]`, mesuré sur msp1 en J0.
- Versionne le GLB compressé (pas l'original de 8 Mo) si c'est possible. Sinon, explique ton choix dans le rapport.
- Avant tout réimport, vérifie que `source/n3u/*/etapes.json` reste identique. S'il changeait, n'importe que les GLB.

## Site

- `/explorer/` (choix du profil) et `/explorer/<profil>/`, avec `<model-viewer>` (`@google/model-viewer`, version épinglée) servi par le site. Copie-le de `node_modules` avec un passthrough dans `eleventy.config.js`, comme Alpine. Le décodeur meshopt est servi aussi : **pas de CDN**.
- La CSP de `deploy/.htaccess` est déjà prête (`'wasm-unsafe-eval'`, `blob:`) : ne touche pas à `.htaccess`. Teste la page sous cette CSP dans Playwright (en-tête injecté par une route) : aucune erreur dans la console.
- Le modèle se charge seulement à l'ouverture de la page, avec un indicateur de chargement. Sur téléphone, il faut un repli lisible si WebGL manque : lien vers le mode Souder et vers le guide.
- Accessibilité : la liste des pièces existe aussi en HTML (pas seulement en 3D), les cibles tactiles font au moins 44 px, `prefers-reduced-motion` est respecté (pas de rotation automatique).
- **Menu et accueil : tu n'y touches pas.** Le chantier « habillage » rend Explorer actif dès qu'une page d'URL `/explorer/` existe dans `collections.all`. Il te suffit donc de créer `/explorer/`.

## Contrôles (`scripts/controles/explorer.mjs`)

- Le GLB compressé de chaque profil existe et son empreinte correspond à `PROVENANCE.json`.
- Chaque référence posée (hors H* et TP*, comme prévu en J0) existe comme nœud nommé du GLB. Lis l'en-tête JSON du GLB en Node, sans dépendance lourde si possible.
- Taille de chaque GLB sous un plafond documenté.

Tests navigateur : `/explorer/msp1/` se charge, on choisit une étape, une pièce s'affiche dans le panneau, aucune erreur console.

Le PDF et `npm test` existants restent verts. Les images que tu ajoutes pèsent chacune moins de 100 Ko.
