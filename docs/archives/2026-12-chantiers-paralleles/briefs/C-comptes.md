> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Chantier C — Comptes via ForêtMap et avancement par carte (jalon J4)

Deux dépôts, deux PR en brouillon :
- **ForetMap** (`oliviera999/ForetMap`) : une PR qui ajoute l'API d'avancement. **Accord écrit d'Oliv donné dans la session orchestratrice le 09/12/2026 pour cette PR, et pour elle seule.** Ajoute le dépôt avec `add_repo` en accès `push`. Branche suggérée : `claude/buildiot-avancement` (ou celle que ta session impose). Lis et respecte son `CLAUDE.md` et ses règles `.cursor/rules/` : migrations idempotentes `migrations/NNN_*.sql` (vérifie que le numéro n'est pris par aucune PR ouverte), SQL paramétré, logger Pino, tests `tests/*.test.js`, `docs/API.md`, `CHANGELOG.md` sous `[Non publié]`, `npm run lint` et `npm run format:check`, ne pas toucher au champ `version`. **Le connecteur MCP `foretmap` agit sur la prod : ne l'utilise pas pour écrire.** Lecture seulement, et seulement si c'est utile.
- **buildiot**, branche `claude/j4-comptes`. Fichiers à toi : `src/assets/js/avancement.js`, `src/assets/js/compte.js`, `src/_includes/connexion.njk`, `src/compte/**`, `src/assets/css/compte.css`, `scripts/controles/comptes.mjs`, `tests/comptes*.test.mjs`, `docs/rapports/comptes.md`.

## Décisions fixées par le cahier des charges

- Le site reste **utilisable sans connexion** : l'avancement reste dans le navigateur (clé `buildiot:v1:<profil>:<carte>`, à ne pas renommer).
- La connexion Google passe par le **rebond de ForêtMap** :
  `https://foretmap.olution.info/api/auth/google/start?mode=student&return_origin=https://buildiot.olution.info`.
  Lis comment ForêtMap renvoie l'identité à l'origine de retour (PR ForetMap n° 856, `lib/authRouteHelpers.js`).
- **Le jeton OAuth ou JWT reste en mémoire seulement** : jamais dans l'URL, jamais dans un journal, jamais dans localStorage. Si le retour actuel de ForêtMap passe le jeton dans l'URL, conçois côté ForetMap un retour sûr, par exemple `postMessage` depuis une fenêtre d'origine ForêtMap vers l'origine autorisée, ou un échange de code à usage unique, et documente-le.
- **L'avancement est rattaché à la carte** (profil + numéro du QR). **Aucun nom d'élève n'est stocké par pièce.** L'API garde au plus l'auteur de la dernière mise à jour pour l'audit, selon les conventions de ForetMap.
- **Vue enseignant** : avancement par carte seulement (liste des cartes, fait/total, verrou ouvert ou non, dernière mise à jour). Accès réservé aux rôles enseignants de ForetMap (RBAC existant, `requireTeacher` ou équivalent).
- Ce qu'Oliv règle lui-même sur le serveur, et que tu ne touches pas : `FRONTEND_ORIGINS` (CORS) et `FORETMAP_OAUTH_RETURN_ORIGINS`. Écris-lui dans ta PR les valeurs exactes à mettre.

## Côté ForetMap (API)

- Une table d'avancement par (profil, carte), dont l'état est un JSON validé (taille plafonnée, schéma : `posees`, `pasRecues`, `controles`, `entree`, `depart`, `maj`), sous des routes `/api/buildiot/…`.
- Concurrence : « dernier écrit gagne » sur `maj`, ou fusion simple des pièces posées. Choisis et documente.
- Garde-fous :
  - CORS limité à l'origine buildiot ;
  - limitation de débit ;
  - isolation produit : vérifie comment `lib/products.js` et `lib/productResolver.js` traitent une origine tierce, et ne casse pas l'isolement de G&L ;
  - journal d'audit si c'est la convention.
- Tests backend complets : droits élève et enseignant, validation, CORS. Ajoute `docs/API.md`, `CHANGELOG.md` et la doc de référence `docs/reference/` si le changement est visible.

## Côté buildiot (client)

- `src/_includes/connexion.njk` est inclus automatiquement dans l'en-tête s'il existe. Il contient un bouton « Se connecter avec ForêtMap », qui reste **masqué si l'API ne répond pas**, et l'état connecté.
- `avancement.js` garde son API synchrone (localStorage d'abord). Une fois connecté, il synchronise en arrière-plan : il envoie après chaque enregistrement (avec un délai d'attente avant envoi) et récupère à l'ouverture d'une carte. Quand un état plus récent arrive, il émet `window.dispatchEvent(new CustomEvent('avancement:maj', { detail: etat }))`. `souder.js` écoute déjà cet évènement : ne modifie pas `souder.js`.
- La page enseignant est `/compte/cartes/`.
- La CSP de `deploy/.htaccess` autorise déjà `https://foretmap.olution.info` en `connect-src` et `form-action` : ne la touche pas. Si tu as besoin d'autre chose (`frame-src` pour une fenêtre, par exemple), écris-le dans ton rapport pour l'orchestrateur.
- Tests navigateur : l'API est simulée avec une route Playwright. On vérifie la connexion, la synchronisation, le fonctionnement hors connexion intact, et que le jeton n'apparaît ni dans l'URL ni dans localStorage.

## Ordre de fusion

La PR ForetMap d'abord, puis buildiot. La PR buildiot doit marcher même si l'API n'est pas encore déployée : bouton masqué, rien ne casse. Note sur la PR ForetMap : sa CI ne tourne qu'au passage « Ready for review ». Lance donc localement `npm run lint`, `npm run format:check`, `npm test` et `npm run test:ui`, et montre les résultats dans la PR.
