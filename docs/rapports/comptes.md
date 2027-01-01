> **Rapport figé (09/12/2026, complété le 26/12/2026).** Rapport de fin du chantier des comptes (PR n° 8, puis
> n° 17). Il n'est plus tenu à jour : les chiffres, les PR « en brouillon » et les demandes « à
> l'orchestrateur » décrivent l'état de ce jour-là. Ce qui restait ouvert est repris dans
> [`ETAT.md`](../../ETAT.md) (mise à jour du 01/01/2027). Le site d'aujourd'hui est décrit dans
> [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md). **La décision n° 1 de ce rapport (« le plus récent gagne ») n'est plus
> en vigueur** : l'audit de décembre 2026 l'a remplacée par une fusion à trois états, parce qu'elle pouvait
> effacer l'avancement du serveur. Le protocole actuel est décrit dans `docs/architecture.md` et en tête de
> `src/assets/js/avancement.js`.

# Rapport du chantier C — Comptes via ForêtMap et avancement par carte (J4)

_09/12/2026. Deux PR en brouillon : ForetMap (API, à fusionner d'abord) et buildiot (client)._

## En bref, pour Oliv

- Le site **reste entièrement utilisable sans connexion**. Le bouton « Se connecter avec
  ForêtMap » n'apparaît que si l'API de ForêtMap répond : tant que la PR ForetMap n'est pas
  fusionnée et déployée, rien ne change pour les élèves.
- Une fois connectée, une équipe retrouve l'avancement de sa carte sur n'importe quel
  téléphone ou poste. L'avancement est rangé **par carte** (profil + numéro du QR), jamais
  au nom d'un élève.
- Une page enseignant, `/compte/cartes/`, liste les cartes : pièces posées sur le total,
  verrou de mise sous tension ouvert ou fermé, dernière mise à jour. Le lien « Cartes »
  apparaît dans l'en-tête pour un compte enseignant.

### À régler sur le serveur de ForêtMap (toi seul), après la fusion de la PR ForetMap

| Variable | Valeur à mettre | Pourquoi |
|---|---|---|
| `FRONTEND_ORIGINS` | `https://buildiot.olution.info` | Ouvre l'API `/api/buildiot` au site. Elle est **vide aujourd'hui** (vérifié de l'extérieur : ForêtMap renvoie toujours `https://foretmap.olution.info`, donc seule `FRONTEND_ORIGIN` est réglée). L'origine buildiot est retirée du CORS général : le reste de ForêtMap ne change pas. Si un jour la liste contient déjà d'autres origines, **ajouter** celle-ci à la fin, séparée par une virgule. |
| `FORETMAP_OAUTH_RETURN_ORIGINS` | si elle est **définie** : ajouter `,https://buildiot.olution.info` à sa valeur actuelle ; si elle n'existe pas : ne rien faire | Autorise le retour de Google vers buildiot. Je n'ai pas pu lire sa valeur (secret serveur). |

Puis redémarrer ForêtMap. Contrôle : la page d'accueil de buildiot affiche « Se connecter avec
ForêtMap » en haut à droite.

## Ce qui est fait

### ForetMap (PR séparée, branche `claude/buildiot-avancement`)

- Migration `408_buildiot_avancement.sql` (numéro libre : aucune PR ouverte n'ajoute de
  migration) : table `buildiot_avancement` (profil, carte, état JSON, `maj`, `maj_par`).
- Routes `/api/buildiot/*` : `GET /etat` (public), `POST|DELETE /session`,
  `POST /session/code` (double authentification), `GET|PUT /avancement/:profil/:carte`,
  `GET /cartes` (enseignants : `teacher.access`, la même règle que `requireTeacher`).
- **Retour Google sans jeton dans l'URL.** Le retour habituel de ForêtMap met la session dans
  l'adresse (`#oauth=…`). Pour buildiot, ForêtMap pose à la place un cookie httpOnly (illisible
  par une page web) sur son propre domaine, limité à `/api/buildiot/session`, et renvoie vers
  `https://buildiot.olution.info/#foretmap=connecte`, sans aucun secret. buildiot demande
  ensuite un jeton d'une heure, gardé **en mémoire seulement**. Les deux sites partagent le
  domaine `olution.info`, ce qui permet au cookie d'accompagner cette demande.
- Comptes à double authentification (administrateur, n3boss enrôlés) : le code est demandé sur
  buildiot ; le jeton intermédiaire reste lui aussi dans un cookie httpOnly.
- Isolement : jetons signés avec des clés dérivées (un jeton buildiot n'ouvre aucune autre
  route de ForêtMap ou de G&L, et inversement) ; API absente des hôtes G&L et plans (404) ;
  CORS propre, limité à l'origine buildiot ; limiteurs de débit dédiés.
- Tests : `tests/buildiot-etat.test.js` (10), `tests/buildiot-api.test.js` (18),
  `tests/buildiot-oauth.test.js` (6) ; docs `docs/API.md` (« Site buildiot »),
  `docs/EXPLOITATION.md`, durées de conservation, `CHANGELOG.md`.

### buildiot (cette branche, `claude/j4-comptes`)

- `src/_includes/connexion.njk` : bloc de l'en-tête, **masqué par défaut**.
- `src/assets/js/compte.js` : sonde de l'API, connexion, retour de Google (on revient sur la
  page de départ), code de double authentification, déconnexion, vue enseignant. Le jeton n'est
  jamais écrit dans l'adresse, localStorage, sessionStorage ni la console.
- `src/assets/js/avancement.js` : API synchrone inchangée (localStorage d'abord, clé
  `buildiot:v1:<profil>:<carte>` inchangée). Connecté : récupère l'état à l'ouverture d'une
  carte, envoie après 1,5 s sans geste (et tout de suite en quittant la page), émet
  `avancement:maj` quand un état plus récent arrive (serveur ou autre onglet).
- `src/compte/cartes.njk` (+ `cartes.11tydata.js`) et `src/assets/css/compte.css`.
- `scripts/controles/comptes.mjs` : jeton jamais rangé ni journalisé, clé d'avancement
  inchangée, bloc masqué par défaut sur chaque page, vue enseignant complète, API présente dans
  `connect-src`. Essai fait : ajouter `sessionStorage.setItem('x', jeton)` fait échouer la CI.
- `tests/comptes.test.mjs` (9 tests, API simulée par une route Playwright) : API injoignable
  (bouton masqué, Souder intact hors connexion), connexion et retour sur la page de départ,
  jeton absent de l'adresse, de localStorage, de sessionStorage et des cookies, synchronisation,
  « dernier écrit gagne » (409), double authentification, message d'erreur, vue enseignant.

## Décisions prises (sans Oliv)

1. **Concurrence : dernier écrit gagne sur `maj`**, pas de fusion des pièces posées : une
   fusion empêcherait « Annuler » de se propager (une pièce retirée reviendrait). Un appareil
   dont l'horloge avance de plus de 2 minutes est refusé par ForêtMap (400, ForêtMap n° 861) :
   son avancement reste chez lui, et la barre du mode Souder dit à l'élève de régler l'heure.
2. **Session de 12 heures** (une journée de cours), puis retour par Google. Téléphones et postes
   d'atelier sont partagés : « Se déconnecter » ferme tout de suite.
3. **N'importe quel élève connecté peut écrire sur n'importe quelle carte** : la carte
   appartient à l'équipe, pas à un compte. L'auteur de la dernière mise à jour est gardé
   côté ForêtMap pour l'audit (jamais affiché), et s'efface avec son compte.
4. **Le prénom du compte connecté s'affiche dans l'en-tête** (venu de ForêtMap, jamais rangé
   par buildiot) : sur un appareil partagé, on voit tout de suite qui est connecté.
5. Les appels à l'API attendent la fin du chargement de la page, pour ne rien disputer au mode
   Souder (voir le point 1 ci-dessous).
6. Une carte jamais enregistrée sur un appareil porte une date nulle : l'état du serveur
   l'emporte toujours à la première ouverture.
7. **Aucune requête vers ForêtMap hors du site publié** (`https://buildiot.olution.info`) : une
   copie locale ou les tests des autres chantiers n'appellent jamais l'API (le bloc reste
   masqué). Mes tests ouvrent une porte explicite (`window.__buildiotApi`, posé avant le
   chargement de la page, jamais dans l'adresse). En production, tant que `FRONTEND_ORIGINS`
   n'est pas réglée, le navigateur affiche un message CORS dans sa console, sans autre effet.

## Intégration vérifiée

Worktree détaché depuis le socle, puis fusions dans l'ordre P, F, H, X et cette branche : aucun
conflit ; `npm run build`, `pdf`, `verifier` (0 erreur, 0 avertissement) et `npm test` : 64/64.

## Pas fait / limites

- Enrôlement à la double authentification depuis buildiot : si ForêtMap l'impose à un compte
  qui ne l'a pas encore activée, buildiot affiche « active d'abord la double authentification
  dans ForêtMap ».
- Pas de suppression ni de remise à zéro d'une carte depuis la vue enseignant.

## Pour l'orchestrateur (fichiers hors de mon périmètre)

1. **`tests/souder.test.mjs`** : la fragilité relevée ici (boucle de pose qui teste
   `isVisible()` sans attendre le rendu d'Alpine ; 2 échecs sur 4 passages sans aucun de mes
   changements) est corrigée par l'orchestrateur sur le socle (`d1b1b0d`), fusionné dans cette
   branche. Mes propres tests attendent chaque élément (`waitFor`). Indépendamment, les appels à
   l'API de ForêtMap partent après le chargement de la page (décision 5) : lancés plus tôt, ils
   aggravaient nettement cette fragilité.
2. **`src/assets/js/souder.js` (chantier H)** : quand `avancement:maj` apporte un état avec
   `depart: true` alors que la page est sur l'écran de départ, l'écran reste affiché (l'équipe
   doit toucher « C'est parti »). Suggestion : dans l'écouteur, `if (e.depart && this.vue === 'depart') this.vue = 'souder';`.
3. **CSP (`deploy/.htaccess`)** : rien à changer. La connexion est une navigation de page
   entière (pas de fenêtre ni de cadre), et l'API est déjà dans `connect-src`.
4. `README.md` / `ETAT.md` : on peut y mentionner la connexion facultative et `/compte/cartes/`.
