# Comment buildiot est fait

Ce document décrit le dépôt tel qu'il est. Les règles et les pièges sont dans
[`CLAUDE.md`](../CLAUDE.md), les recettes dans [`contribuer.md`](contribuer.md).

## Vue d'ensemble

```
n3_firmwires ──(node scripts/importer-n3u.mjs)──► source/n3u/<profil>/  etapes.json, images *.png,
  (dépôt de la carte)                                                   n3u-<profil>.glb (compressé),
                                                                        n3u-<profil>.boites.json (dérivé)
                                                  source/n3u/couleurs-resistances.svg
                                                  source/n3u/PROVENANCE.json (empreintes de tout cela)

Docs des guides ──(scripts/importer-docs.py, une seule fois)──► data/guides/<id>.md

écrit à la main : data/guides/*.md · data/fiches/*.yml · data/glossaire/*.yml · data/profils.yml
                  data/alternatives.yml · data/a-trancher.yml
généré, relu    : data/securite.lock.json (node scripts/figer-securite.mjs)

        ▼  lib/ : lire, contrôler la forme, fusionner, rendre les textes en HTML
        ▼  src/_data/*.js : préparer les données de chaque famille de pages
        ▼  src/**/*.njk + src/assets/{css,js}

npm run build   Eleventy ─► _site/   (pages, images WebP, fichiers tiers copiés, liens de glossaire)
npm run pdf     WeasyPrint lit _site/guide/<id>/ ─► _site/pdf/guide-<id>.pdf
npm run verifier   scripts/verifier.mjs + scripts/controles/*.mjs, sur les données et sur _site/
npm run chrono  compte les appuis du mode Souder
npm test        tests/*.test.mjs, sur lib/ et sur _site/ dans un navigateur

PR ─► verifier.yml (build, pdf, verifier, chrono, tests)
fusion dans main ─► publier.yml (build, pdf, verifier) ─► branche « site » ─► tâche planifiée du serveur

navigateur : localStorage (avancement par carte) ⇄ facultatif : API /api/buildiot de ForêtMap
```

Le serveur ne calcule rien : tout est construit par la CI, puis copié.

## Les sources

| Source | Qui l'écrit | Ce qu'elle porte |
|---|---|---|
| `source/n3u/<profil>/etapes.json` | `n3_firmwires`, par import | Pièces (valeur, empreinte, sens, brochage, étape, tolérance), étapes, cavaliers, pièces non posées. |
| `source/n3u/<profil>/*.png` | import | Images d'étape : toute la carte, les pièces de l'étape en couleur, le reste en gris. |
| `source/n3u/<profil>/n3u-<profil>.glb` | import | Modèle 3D compressé (meshopt). Chaque pièce y est un nœud nommé par sa référence. |
| `source/n3u/<profil>/n3u-<profil>.boites.json` | import (dérivé) | Place et taille de chaque pièce, mesurées sur le modèle d'origine. |
| `source/n3u/PROVENANCE.json` | import | Commit d'origine, date, empreinte de chaque fichier. |
| `data/guides/<id>.md` | à la main | Texte des cinq guides. Une section `##` par étape. |
| `data/fiches/<famille>.yml` | à la main | Textes des fiches pièces. Schéma : `data/fiches/LISEZMOI.md`. |
| `data/glossaire/<rubrique>.yml` | à la main | Termes du glossaire. Schéma : `data/glossaire/LISEZMOI.md`. |
| `data/profils.yml` | à la main | Liste des profils, nom, résumé, question de départ. |
| `data/alternatives.yml` | à la main | Alternatives des pièces autres que résistances et condensateurs. |
| `data/a-trancher.yml` | à la main | Points ouverts ou décidés. Champs décrits en tête du fichier. |
| `data/securite.lock.json` | `scripts/figer-securite.mjs` | Texte exact de chaque passage de sécurité des guides. |

`scripts/importer-n3u.mjs` prépare l'import dans un dossier d'attente, puis l'échange d'un coup avec
`source/n3u/` : une erreur en route laisse les données intactes. Si un `etapes.json` a changé, il
n'importe que les modèles 3D et le dit : les guides ont été relus sur l'ancienne version.

## `lib/` : le modèle

| Fichier | Rôle |
|---|---|
| `lib/modele.mjs` | `charger()` lit `etapes.json`, les guides, `profils.yml` et `a-trancher.yml`, contrôle leur forme et rend un seul objet : guide commun, profils (pièces, étapes, lots de Souder, contrôles C1 à C9, pièces d'alimentation, points ouverts). Exporte `PROFILS` et `GUIDES`, lus dans `data/profils.yml`. |
| `lib/tolerances.mjs` | Met en forme la tolérance des résistances et condensateurs (classe, plage, étiquette), écrit les valeurs en clair (« 4,7 kΩ »), calcule leurs alternatives et lit `data/alternatives.yml` pour les autres pièces. |
| `lib/fiches.mjs` | Lit `data/fiches/`, trouve la fiche d'une pièce pour un profil. Porte les fonctions partagées entre surfaces : pièces d'alimentation, rôle affiché, emplacements laissés vides par étape, et la règle « aucun chiffre sans étiquette ». |
| `lib/glossaire.mjs` | Lit `data/glossaire/`, contrôle les entrées, et pose les liens de définition dans un texte HTML (`lierTermes`). |
| `lib/rendu.mjs` | Transforme un texte Markdown en HTML : encadrés d'Olu, images d'étape, marques entre crochets, espaces insécables, puis liens de glossaire. |
| `lib/cavaliers.mjs` | Calcule les vues des cavaliers : embases et capuchons (données), textes (guides), place sur le plan (`boites.json`), contour de la carte et broche 1 (en-tête du modèle 3D). |
| `lib/explorer.mjs` | Compresse un modèle 3D à l'import et lit l'en-tête d'un modèle. |

## `src/_data/` : les données des pages

Chaque fichier exporte une seule fonction, appelée par Eleventy au build.

| Fichier | Pour quelles pages | Ce qu'il ajoute au modèle |
|---|---|---|
| `src/_data/modele.js` | guides, Souder, fiches, Imprimer, accueil | Le HTML des guides, les fiches jointes aux pièces, les données compactes de Souder (`donnees-souder`). |
| `src/_data/composants.js` | `/composants/` | Une ligne par pièce et par profil : valeur, famille, tolérance, alternatives. |
| `src/_data/explorer.js` | `/explorer/` | Pour chaque pièce : étape, valeur, rôle, sens, drapeaux, adresse de sa fiche, place sur la carte ; adresse du modèle 3D, suffixée par le début de son empreinte (`?v=…`). |
| `src/_data/glossaire.js` | `/glossaire/`, `/glossaire.json` | Entrées rendues en HTML et index des références de la carte. |
| `src/_data/cavaliers.js` | `/cavaliers/` | Plan, tableau et vue d'ensemble des cavaliers. |

`src/compte/cartes.11tydata.js` donne à la vue enseignant les profils sous la même forme que
`donnees-souder`, pour qu'elle calcule comme Souder.

## Les pages

| Adresse | Gabarit |
|---|---|
| `/` | `src/index.njk` |
| `/souder/`, `/souder/<profil>/` | `src/souder/index.njk`, `src/souder/profil.njk` |
| `/imprimer/`, `/guide/<id>/` | `src/imprimer/index.njk`, `src/guide/guide.njk` |
| `/piece/`, `/piece/<profil>/`, `/piece/<profil>/<référence>/` | `src/piece/index.njk`, `profil.njk`, `fiche.njk` |
| `/composants/` | `src/composants/index.njk` |
| `/explorer/`, `/explorer/<profil>/` | `src/explorer/index.njk`, `profil.njk` |
| `/cavaliers/`, `/cavaliers/<profil>/` | `src/cavaliers/index.njk`, `profil.njk` |
| `/glossaire/`, `/glossaire.json` | `src/glossaire/index.njk`, `glossaire-json.njk` |
| `/compte/cartes/` | `src/compte/cartes.njk` |
| `/404.html`, `/licences.txt` | `src/404.njk`, `src/licences.njk` |

Toutes les pages passent par `src/_includes/base.njk` (en-tête, menu, pied de page). Le bloc de
connexion est `src/_includes/connexion.njk`.

`eleventy.config.js` fait le reste : copie des styles, scripts, polices et fichiers tiers (liste
`TIERS`), conversion des images d'étape en WebP (liste `IMAGES_CONVERTIES`), et la transformation
« glossaire », qui pose les liens de définition dans le contenu (`<main>`) de chaque page, sauf
`/glossaire/`.

## `src/assets/js/` : ce qui tourne dans le navigateur

| Fichier | Rôle |
|---|---|
| `avancement.js` | L'avancement d'une carte : lecture, écriture, liste, remise en forme d'un état abîmé, compteur et règle du verrou (`Avancement.bilan`), synchronisation facultative. Son en-tête est la référence écrite du protocole. |
| `souder.js` | Le mode Souder (avec Alpine) : étapes, lots, « Annuler », verrou, bulles d'Olu. |
| `compte.js` | Connexion par ForêtMap, jeton gardé en mémoire, vue enseignant. |
| `composants.js` | Page Composants : filtres, stock, export CSV. |
| `explorer.js` | Explorer : modèle 3D, étiquettes, panneau d'une pièce, filtres (polarisées, alimentation, cavaliers). Marche aussi sans la 3D. Accepte `?ref=R24` pour ouvrir sur une pièce. |
| `glossaire.js` | Ouvre la définition d'un mot sur la page en cours ; recherche de `/glossaire/`. |
| `habillage.js` | Présentation à l'écran seulement : photos, sommaire, blocs repliés ouverts à l'impression. |
| `cavaliers.js` | Ajoute le bouton « Imprimer cette page ». |

Styles : `site.css` (commun), `souder.css`, `glossaire.css`, `composants.css`, `explorer.css`,
`cavaliers.css`, `compte.css`, `imprimer.css` (impression et PDF). `/css/piece.css` est produit par
`src/piece/piece-css.njk`.

### Ce que le navigateur garde

Rien de personnel : ni nom, ni identifiant de personne.

| Clé | Où | Contenu |
|---|---|---|
| `buildiot:v1:<profil>:<carte>` | `localStorage` | L'état d'une carte (voir ci-dessous). |
| `buildiot:sync:v1:<profil>:<carte>` | `localStorage` | La « base » : copie du dernier état que ce navigateur sait commun avec le serveur. |
| `buildiot-composants-stock` | `localStorage` | Page Composants : pièces déjà en stock. |
| `buildiot-composants-cartes` | `localStorage` | Page Composants : nombre de cartes à construire par profil. |
| `buildiot:souder` | `sessionStorage` | Carte, vue et étape affichées dans cet onglet (retour d'une fiche). |
| `buildiot:sync:attente` | `sessionStorage` | La carte dont un geste attend encore son envoi. |
| `buildiot:compte:retour`, `buildiot:compte:evenement` | `sessionStorage` | Page à rouvrir après la connexion Google, retour en attente. Pas de secret. |

État d'une carte :

```
{ v: 1, profil, carte, depart: vrai ou faux, entree: identifiant ou null,
  posees: [références], pasRecues: [références], controles: { "C1.0": true, … }, maj: date ISO }
```

Les cases des contrôles sont rangées par position : `"C1.0"` est la première case du contrôle C1.
Tout état lu (stockage, autre onglet, serveur) passe par `Avancement.normaliser`.

### Évènements entre scripts

| Évènement | Émis par | Sens |
|---|---|---|
| `avancement:maj` | `avancement.js` | Un état venu d'ailleurs (serveur, autre onglet) remplace celui de la page. La page doit l'adopter. |
| `avancement:alerte` | `avancement.js` | Un texte à dire à l'élève (heure de l'appareil, ForêtMap ne répond pas). Texte vide : plus rien à dire. |
| `compte:change` | `compte.js` | Connexion ou déconnexion : `{ connecte, utilisateur }`. |

### Le verrou de mise sous tension

`Avancement.bilan(données du profil, état)` est la seule écriture de la règle. Le verrou est ouvert
quand trois listes sont vides : pièces d'alimentation pas encore posées (liste fixe du profil, plus
l'entrée choisie au départ), contrôles carte débranchée incomplets (C1 à C7), points non décidés
marqués `bloque_mise_sous_tension` dans `data/a-trancher.yml`. Souder et la vue enseignant
l'appellent tous les deux.

### Connexion et synchronisation (facultatives)

Le site marche sans compte. La connexion n'ajoute qu'une chose : l'avancement de la carte ouverte
se retrouve sur un autre appareil.

**Connexion** (`compte.js`)

- L'API de ForêtMap n'est appelée que depuis `https://buildiot.olution.info`. Ailleurs, aucune
  requête ne part et le bloc reste masqué. Sur une copie locale seulement, les tests ouvrent une
  porte en posant `window.__buildiotApi`.
- Le bloc reste masqué tant que `GET /api/buildiot/etat` n'a pas répondu et que l'on ne sait pas si
  une session est déjà ouverte : un élève connecté ne voit jamais « Se connecter ».
- « Se connecter » part vers la connexion Google de ForêtMap par un lien suivi par la page (pas un
  formulaire). Au retour, ForêtMap a posé un cookie sur son propre domaine et renvoie
  `#foretmap=connecte` (ou `code`, ou `#oauth_error=…`), sans secret dans l'adresse. Le fragment est
  effacé aussitôt et la page de départ rouverte.
- `POST /api/buildiot/session` rend un jeton d'une heure, gardé **en mémoire seulement**.
  `POST /api/buildiot/session/code` envoie le code de double authentification. `DELETE
  /api/buildiot/session` déconnecte.
- Une panne passagère de ForêtMap ne déconnecte pas. Une vraie fin de session (réponse 401 ou 403)
  est dite à l'élève.
- Vue enseignant : `GET /api/buildiot/cartes`.

**Synchronisation : fusion à trois états** (`avancement.js`)

Trois états par carte : « ici » (ce navigateur), « distant » (ce que rend le serveur) et « base »
(le dernier état commun connu).

- Un échange = lire le serveur (`GET /api/buildiot/avancement/<profil>/<carte>`), fusionner, ranger
  ici, renvoyer si le serveur n'a pas tout (`PUT`, même adresse). Jamais d'écriture sans lecture
  juste avant.
- `Avancement.fusionner(base, ici, distant)` est une fonction pure. Pièces posées et pièces pas
  reçues : tout ce qu'un des deux côtés a, moins ce que l'un des deux a retiré depuis la base (un
  « Annuler » sur un appareil retire donc la pièce sur l'autre). Sans base : la réunion des deux.
  Contrôles : case par case, la valeur du côté qui a changé depuis la base. La décision se prend
  sur le contenu, jamais sur l'heure.
- Quand : à l'ouverture d'une carte, à la connexion, au retour du réseau, au retour de l'onglet au
  premier plan, et 1,5 s après chaque geste. En quittant la page, ce qui attend part tout de suite.
  Si la page disparaît avant la fin, la page suivante du site reprend l'envoi
  (`buildiot:sync:attente`), sinon la prochaine ouverture de la carte.
- Réponse 409 (le serveur a changé entre-temps) : nouvelle fusion avec l'état qu'il rend, puis
  nouvel envoi, trois fois au plus.
- Échec (réseau, serveur) : l'état reste ici. Nouveaux essais après 5 s, 15 s, puis chaque minute.
  Au deuxième échec de suite, la barre de Souder le dit à l'élève.
- Réponse 400 « horloge » : ForêtMap refuse un état daté de plus de 2 minutes en avance. La barre
  dit de régler l'heure de l'appareil.
- Un état du serveur n'est accepté que s'il a la bonne forme et s'il est celui de la carte demandée.
- « Se déconnecter » envoie d'abord ce qui attend (`Avancement.vider`, 3 s au plus).
- Un autre onglet du même navigateur est suivi par l'évènement `storage`.

Cette fusion remplace la règle « le plus récent gagne » du premier chantier (décision n° 1 de
[`rapports/comptes.md`](rapports/comptes.md)), qui pouvait effacer l'avancement du serveur. La clé
`buildiot:v1:<profil>:<carte>`, la forme de l'état et l'API de ForêtMap n'ont pas changé.

Limites connues :

- entre la lecture et l'écriture (quelques dixièmes de seconde), un autre appareil peut écrire sans
  que le serveur le signale : le dernier écrit gagne alors. Seul ForêtMap pourrait fermer cette
  fenêtre, en refusant une écriture quand l'état a changé depuis la lecture ;
- un appareil qui n'a jamais vu la carte n'a pas de base : la fusion est une réunion, rien ne peut
  y être retiré ;
- seule la carte ouverte se synchronise ;
- un appareil dont l'heure avance de plus de 2 minutes reste refusé par ForêtMap.

## Contrôles et tests

`scripts/verifier.mjs` contrôle, dans l'ordre : la forme des données ; les données importées
(empreintes de `PROVENANCE.json`) ; les rôles et les pièces citées ; les étapes ; les marques de
relecture ; le site construit (liens, rien d'externe, pas d'adresse e-mail) ; la sécurité ; les
PDF ; le cache du serveur ; puis chaque fichier de `scripts/controles/`. Une erreur arrête la CI,
un avertissement est listé.

| Fichier de `scripts/controles/` | Ce qu'il contrôle |
|---|---|
| `cavaliers.mjs` | Chaque embase a sa place sur le plan ; le guide et les données concordent. |
| `comptes.mjs` | Jeton jamais rangé, pas de console, clé d'avancement inchangée, bloc de connexion masqué par défaut. |
| `contenu.mjs` | Complément de relecture hors crochets, crochet brut dans une page, colonnes « Laissé vide ». |
| `explorer.mjs` | Empreinte et taille des modèles 3D, chaque pièce est un nœud du modèle, rien d'externe, adresse du modèle à jour, lien de chaque cavalier vers son plan. |
| `fiches.mjs` | Une fiche par pièce posée, chiffres étiquetés, tolérances, Souder et Explorer disent la même chose. |
| `glossaire.mjs` | Forme des entrées, page et JSON complets, aucun lien là où il gênerait. |
| `habillage.mjs` | Décor limité à l'écran, description de chaque page, polices servies par le site. |
| `publication.mjs` | `.htaccess` (cache, page 404), PDF (pages, poids, liens), images publiées, `/licences.txt`. |
| `relecture-polarite.mjs` | Nombre de marques `[RELIRE POLARITÉ…]`, ordre C1 à C7 puis C8 et C9. |

**Le contrôle de sécurité figé.** Comparer un guide à sa page ne voit pas un avertissement retiré :
le texte et la page changent ensemble. `data/securite.lock.json` garde donc, par guide, le texte
exact de chaque passage de sécurité (un paragraphe, une puce ou une ligne de tableau qui contient
un mot de `MOTS_SECURITE`). `verifier` échoue si un passage figé manque dans un guide, ou si un
passage de sécurité du guide n'est pas figé. Tout changement devient ainsi une ligne visible dans
la PR. Ensuite, `verifier` retrouve chaque bloc du guide, mot pour mot, dans la page construite.

**Tests** (`tests/*.test.mjs`, `node:test`). Sans navigateur : `modele`, `rendu`, `tolerances`,
`fiches-regles`, `lier-termes`, `contenu`, `importer`. Dans Chromium (Playwright) : `souder`,
`comptes`, `composants`, `explorer`, `cavaliers`, `fiches`, `glossaire`, `habillage`, `publication`,
`relecture-polarite`. `tests/_outils.mjs` fournit le serveur local commun : il sert `_site/` avec la
politique de sécurité de `deploy/.htaccess` et la page 404 du site. Tous les tests dans le
navigateur tournent donc sous la politique de sécurité de production. L'API de ForêtMap y est
toujours simulée : aucun appel réel.

## Le serveur : `deploy/.htaccess`

Copié à la racine du site. Il règle quatre choses.

**Politique de sécurité du contenu (CSP)**, sur une seule ligne (les tests la lisent là) :

| Directive | Valeur | Pourquoi |
|---|---|---|
| `default-src` | `'self'` | Par défaut, rien ne se charge hors du site. |
| `script-src` | `'self' 'unsafe-eval' 'wasm-unsafe-eval'` | Alpine évalue les expressions écrites dans les gabarits ; le décodeur des modèles 3D est en WebAssembly. |
| `style-src` | `'self' 'unsafe-inline'` | Styles posés par Alpine et par model-viewer. |
| `img-src` | `'self' data: blob:` | Images fabriquées dans la page, prévu pour model-viewer. |
| `font-src` | `'self'` | Polices servies par le site. |
| `connect-src` | `'self' https://foretmap.olution.info` | L'API de ForêtMap, rien d'autre. |
| `worker-src` | `'self' blob:` | Tâches de fond, prévu pour model-viewer. |
| `object-src` | `'none'` | Ni greffon ni `<object>`. |
| `base-uri` | `'self'` | Une balise `<base>` ne peut pas détourner les liens. |
| `frame-ancestors` | `'none'` | Le site ne s'affiche dans aucun cadre. |
| `form-action` | `'self'` | Aucun formulaire ne part vers un autre site. |

S'y ajoutent `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
et `X-Frame-Options: DENY`.

**Cache.** Pages, styles, scripts, données et fichiers `.txt` : `no-cache` (le navigateur redemande
à chaque visite si le fichier a changé ; les noms de fichiers sont fixes). Images, PDF et modèles
3D : un jour. Polices : un an. L'adresse du modèle 3D porte le début de son empreinte (`?v=…`) : un
modèle réimporté n'est pas servi depuis un vieux cache.

**Compression.** Textes, scripts, JSON, SVG et modèles 3D sont déclarés à compresser à la volée.
Ce que le serveur fait réellement se vérifie en ligne (voir [`ETAT.md`](../ETAT.md)).

**Divers.** Page d'erreur du site (`/404.html`), liste des dossiers désactivée, accès à `.git`
refusé (le dossier publié est un clone de la branche `site`).

## La CI

- `.github/workflows/verifier.yml`, sur chaque PR : build, PDF, `verifier`, `chrono`, tests. Le
  navigateur des tests est gardé en cache ; ce cache ne sert à toutes les PR que s'il a été créé
  par un lancement sur `main`.
- `.github/workflows/publier.yml`, à chaque fusion dans `main` : build, PDF, `verifier`, puis
  `_site/` devient l'unique commit de la branche `site`, avec le commit publié dans `version.txt`.
  Un échec laisse la branche `site` intacte.
