> **Document historique (08/12/2026).** Plan écrit avant le code (PR n° 1). Plusieurs choix ont été réalisés autrement : la structure réelle du dépôt est dans `docs/architecture.md`. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../CLAUDE.md) et [`docs/architecture.md`](../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Plan J0 — site buildiot (guides de soudure n3-universal rev 0.3.0)

Rédigé le 08/12/2026, complété le même soir. Sources lues : `oliviera999/n3_firmwires`, commit
`cd64d8a` (07/12/2026), dossier `hardware/n3-universal/exports/guide-soudure/` (lecture seule) ;
les cinq Docs des guides et le document d'analyse du site (lecture seule).

## 1. Structure du dépôt proposée

```
buildiot/
├─ ETAT.md                     état du chantier (mis à jour à chaque arrêt)
├─ README.md
├─ package.json / package-lock.json   versions épinglées (exactes, sans ^)
├─ eleventy.config.js
├─ source/n3u/                 copie figée des données de n3_firmwires (jamais éditée à la main)
│  ├─ PROVENANCE.json          dépôt, commit, date, empreintes SHA-256 des fichiers copiés
│  └─ <profil>/etapes.json     + images d'étapes (PNG) + GLB d'origine
├─ data/                       SOURCE UNIQUE éditée à la main
│  ├─ guides/commun.md         texte du guide commun (consignes, sécurité, conseils d'Olu)
│  ├─ guides/<profil>.md       texte du profil, une section par étape (en-tête YAML : refs, Olu, encadrés)
│  ├─ pieces.yml               fiches pièces (une entrée par référence)
│  ├─ types.yml                fiches par type de composant (valeur + empreinte), voir § 3
│  ├─ a-trancher.yml           points ouverts, avec statut décidé / à trancher
│  └─ charte.yml               couleurs, polices, logos par guide
├─ scripts/
│  ├─ importer-n3u.mjs         copie source/n3u depuis un clone de n3_firmwires + PROVENANCE
│  ├─ compresser-glb.mjs       glTF Transform (meshopt) → src/assets/3d/
│  ├─ verifier.mjs             contrôles bloquants de la CI (§ 5)
│  └─ pdf.py                   WeasyPrint : un PDF par profil
├─ src/                        gabarits Eleventy (Nunjucks), CSS, JS Alpine
│  ├─ _data/                   chargement et fusion source/n3u + data/
│  ├─ souder/  explorer/  imprimer/
│  ├─ assets/fonts/            Cabin, Raleway (fichiers woff2 hébergés, licence OFL)
│  └─ assets/js/avancement.js  module d'avancement : une interface, stockage local ou distant
├─ deploy/.htaccess            copié dans _site/ (pas d'index de répertoire, cache)
└─ .github/workflows/
   ├─ verifier.yml             sur PR : build + PDF + contrôles (doit être vert)
   └─ publier.yml              sur fusion dans main : build + PDF → force-push de _site/ sur `site`
```

Versions relevées le 08/12/2026 (à épingler au moment de coder) : Eleventy 3.1.8,
Alpine.js 3.17.6, `@google/model-viewer` 4.4.0, `@gltf-transform/cli` 4.5.1, WeasyPrint 70.0.
Alpine et model-viewer sont servis depuis le site (copiés de `node_modules`), pas de CDN.

## 2. Schéma des données

Principe : `etapes.json` reste **intact** dans `source/n3u/` ; tout ce que le site ajoute
(textes, fiches, statuts) vit dans `data/` et est rattaché **par référence de pièce** ou **par
numéro d'étape**. Le build fusionne les deux et **échoue** si un rattachement ne tombe sur rien.

Ce que fournit déjà `etapes.json` (par profil) : titre, révision, `quantite_totale`,
`non_poses`, `note_alimentation`, `ordre_a_verifier`, images ; 8 étapes (refs, lignes par
valeur, polarisées, `touche_alimentation`, `cavaliers` à l'étape 8) ; une fiche technique par
pièce (`ref`, `etape`, `valeur`, `empreinte`, `role`, `polarise`, `orientation`, `nets_pastilles`,
`poser_avant`, `touche_alimentation`, `modele_3d`, `remarque`).

### `data/pieces.yml` (une entrée par référence, 134 références au total)
```yaml
R24:
  famille: resistance          # resistance, diode, condo-ceramique, condo-electrolytique, ...
  circuit: alimentation        # liste fermée, définie dans charte.yml
  simple: "…une phrase : à quoi sert la pièce ici…"
  plus_loin: "…optionnel si types.yml suffit…"
  relu: false                  # passe à true après relecture (agent distinct + Oliv)
  par_profil:                  # seulement si le rôle change selon le profil (ex. C2)
    ffp5cs-12v: { simple: "…" }
```

### `data/types.yml` (46 couples valeur + empreinte distincts)
```yaml
"100n|C_Disc_D5.0mm_W2.5mm_P5.00mm":
  nom: "Condensateur céramique 100 nF"
  plus_loin: "…"
  reperer: "…comment le reconnaître dans le sachet…"
```

### `data/a-trancher.yml`
```yaml
- id: led5-etape
  profils: [ffp5cs-230v, ffp5cs-12v]
  question: "LED5 : étape 4 (avec Q8) ou autre ?"
  statut: a-trancher           # ou decide
  decision: null
  source: "etapes.json, remarque de LED5"
```

### Avancement (navigateur, puis ForêtMap au J4)
Clé `buildiot:v1:<n° de carte>` → `{ profil, posees: [refs], pas_recues: [refs], maj: date }`.
Aucun nom, aucun identifiant de personne. Même forme pour l'API ForêtMap du J4.

## 3. Proposition à valider : fiches pièces à deux niveaux

La décision 5 demande deux niveaux pour toutes les pièces (~140 textes). Les données en donnent
la mesure : **134 références**, mais seulement **46 types** distincts (valeur + empreinte).
Proposition : la **phrase simple** est écrite **par référence** (134 textes : le rôle dans *ce*
circuit diffère d'une résistance à l'autre) ; le **« pour aller plus loin »** est écrit **par
type** (46 textes : ce qu'est un condensateur électrolytique ne change pas d'une carte à l'autre),
avec un complément par référence quand c'est utile. Moins de répétitions, moins d'erreurs à
relire, rien de perdu. Si Oliv préfère 134 « plus loin » distincts, le schéma le permet aussi.

## 4. Écarts relevés entre les données et les guides

Mise à jour du 08/12/2026 (soir) : les cinq Docs ont été retrouvés et lus en entier, et un
croisement automatique guides ↔ `etapes.json` a été fait (script de lecture, hors dépôt).
Résultat global : **toutes les pièces posées de chaque profil sont citées par son guide**, et la
liste « touche à l'alimentation » des pages « À reprendre » est identique à celle de
`etapes.json`, à une exception près (n° 4).

| # | Écart | Profils | Traitement proposé |
|---|---|---|---|
| 1 | Titre de l'étape 6 « Q7, Q12, U1 » dans `etapes.json` alors que l'étape contient **Q11** | ffp5cs 12 V | **Réglé par le guide** : son titre est « Q7, Q11, Q12 et U1 ». Le site prend les **titres des guides** (`data/`), pas ceux de `etapes.json`. Signalé pour une correction future du générateur dans `n3_firmwires` (je n'y écris pas). |
| 2 | LED5 « étape 4 proposée — à trancher » dans `etapes.json` | ffp5cs 230 V et 12 V | Les guides l'ont **placée à l'étape 4** (« Transistor Q8, LED de présence et points de test »). Proposé : statut **décidé (guides du 07/12/2026)**, à confirmer par Oliv. |
| 3 | J2 « étape 5 — à confirmer par les guides » | n3pp, ffp5cs 230 V | Les guides l'ont **placée à l'étape 5** (« Borniers à vis et jack »). Même traitement que le n° 2. |
| 4 | **J1 touche-t-il l'alimentation ?** `etapes.json` dit non ; le guide dit **oui** (bornier de secours en n3pp, « essais sur table seulement » en ffp5cs 12 V) | n3pp, ffp5cs 12 V | Le site prend la règle **la plus prudente** : J1 compte comme pièce d'alimentation, donc il bloque la mise sous tension s'il est « à reprendre ». Sauf si l'équipe déclare au départ « J1 non utilisé » (réglage pris une seule fois). **À confirmer par Oliv.** |
| 5 | Entrée conditionnelle : n3pp « J2 ; J1 seulement en secours », ffp5cs 230 V « J1 **ou** J2, jamais les deux » | n3pp, 230 V | Question posée **une fois au départ** (avec « pas encore reçue »). Avertissement d'origine conservé mot pour mot. |
| 6 | **JP22 « à décider après une mesure du bloc »** : posé si le bloc donne 5,0 V ou moins, ôté s'il donne 5,2 V, USB interdit en même temps tant que la mesure manque | ffp5cs 230 V | Point **à trancher**, avec sa conséquence de sécurité affichée (pas d'USB avec le bloc). Il entre dans le verrou de mise sous tension. Il attend la mesure d'Oliv. |
| 7 | **C2** change selon le profil (100 µF / 16 V sur msp1, validé par Oliv le 07/12 ; 470 µF / 16 V ailleurs) alors que la sérigraphie dit « 470u/16V » | tous | Valeur toujours lue dans `etapes.json` ; l'encadré « la sérigraphie dit 470u, tu poses 100 µF » du guide msp1 est repris. |
| 8 | **JP1** : parqué en 2-3 (msp1, n3pp) ou fermé en 1-2 (ffp5cs) ; TP3 à 0 V ou 3,30 V selon le cas | tous | Rappel à l'étape 8 et dans les contrôles C5 et C8. |
| 9 | **Marques de relecture** dans les textes : `[RELIRE OLIV]` ×65, `[RELIRE POLARITÉ — OPUS]` ×36 | tous | Le guide commun dit qu'elles disparaissent du guide imprimé : elles sont **gardées dans `data/`**, **cachées aux élèves**, et comptées par la CI (rapport visible dans la PR). Proposé : **l'ouverture (J5) est bloquée tant qu'il reste une marque `RELIRE POLARITÉ`**. Cette relecture est faite par un agent Opus distinct pendant J2, puis validée par Oliv. |
| 10 | `[à vérifier]` ×102 (sens sur la carte réelle, valeurs à relever, ordre des broches de l'OLED J13…) | tous | **Toujours visibles** pour l'élève, en bandeau jaune, comme dans la maquette. Jamais supprimés. |
| 11 | `[PHOTO …]` ×60 (à prendre par Oliv) et 8 `[IMAGE …]` du guide commun sans image | tous | Affichés en cadre « photo à venir » avec leur légende ; la CI les **liste** dans son rapport, rien n'est ignoré. |
| 12 | Le document d'analyse du 08/12 proposait un 4e verrou « le professeur valide » | — | **Non retenu** : la décision 3 du cahier des charges dit que le verrou se lève **tout seul**, jamais par un réglage manuel. |
| 13 | H1–H7 (trous de fixation) et TP1–TP4 absents du modèle 3D ; borniers en substitut [à vérifier] ; DevKit simplifié | tous | Normal. En Explorer : mention ou repère à plat ; la CI tolère ces refs (liste fermée). |
| 14 | `non_poses` : 26 à 62 emplacements non peuplés selon le profil | tous | Jamais proposés dans Souder ; gris dans Explorer. |
| 15 | `ordre_a_verifier` vide partout ; `poser_avant` renseigné (D12 avant C1, JP1 avant Q7/U1…) | tous | L'ordre de Souder respecte `poser_avant` ; la CI vérifie qu'aucune étape ne le viole. |

Chiffres des profils (tirés de `etapes.json`) : msp1 86 pièces, 12 polarisées, 21 touchant
l'alimentation ; n3pp 78 / 11 / 21 ; ffp5cs 230 V 96 / 12 / 22 ; ffp5cs 12 V 114 / 17 / 28.

### Import des textes des guides

Les Docs se lisent par le connecteur Docs, pas depuis la CI. Proposé : **un import unique** au
début de J1 (je convertis les cinq Docs en fichiers `data/guides/*.md` avec un en-tête YAML par
étape), puis **`data/` devient la seule source** et les Docs passent en archive datée. Les
modifications se font ensuite dans le dépôt, par PR. Une ligne `PROVENANCE` garde, pour chaque
guide, le lien du Doc et sa révision lue (commun rev 19, msp1 rev 25, n3pp rev 14, ffp5cs 230 V
rev 11, ffp5cs 12 V rev 13, lues le 08/12/2026). **À confirmer par Oliv** (c'était la question 2
de l'analyse).

### Logo et portraits d'Olu

Le logo n³ et les portraits d'Olu sont intégrés aux Docs (7 images PNG lisibles par le
connecteur, plus les 8 poses de `n3_firmwires/.../olu/`). Ils **ne seront versionnés dans le
dépôt public qu'après l'accord écrit d'Oliv** (contrôle de diffusion). D'ici là, le site
utilise des emplacements neutres.

## 5. Contrôles bloquants de la CI (`scripts/verifier.mjs`)

- `etapes.json` conforme au schéma attendu ; empreintes SHA-256 = `PROVENANCE.json`.
- Chaque pièce citée a une fiche (`pieces.yml`) et un type (`types.yml`) ; aucune fiche orpheline.
- Chaque ref (hors H*, TP*) existe comme nœud du GLB compressé.
- Aucun chiffre sans étiquette `[mesuré]` / `[simulé]` / `[estimé]` / `[à vérifier]` dans `data/`.
- Chaque `[IMAGE …]` du guide commun sans image est **listé** dans le rapport (pas ignoré).
- Chaque avertissement du guide d'origine (liste figée à l'import) se retrouve dans le site et le PDF.
- Marques `[RELIRE …]` comptées et listées dans le rapport ; aucune ne sort dans le site élève ni le PDF.
- Liens internes valides ; 5 PDF générés.

## 6. Poids du 3D (essai réel sur msp1)

GLB d'origine : 7,6 à 8,0 Mo par profil `[mesuré]` (≈ 247 000 triangles, 82 maillages, 160 nœuds,
aucune texture). Essai glTF Transform 4.5.1, sans fusion des nœuds (pour garder les refs) :

| Traitement | Fichier | Transféré (gzip -9) |
|---|---|---|
| Origine | 7,63 Mo | 1,42 Mo |
| meshopt | 3,09 Mo | **0,47 Mo** |
| Draco | 3,83 Mo | 0,74 Mo |
| meshopt + simplification 30 % | 2,95 Mo | 0,40 Mo |

Tous `[mesuré]` sur msp1, les autres profils devraient être proches `[estimé]`. Choix proposé :
**meshopt sans simplification** (meilleur rapport, décodeur léger, pas de perte visible) ;
chargé seulement à l'ouverture d'Explorer ou de l'aperçu 3D. Souder n'en dépend pas : il
utilise les PNG d'étape (≈ 150–370 Ko chacun `[mesuré]`), qu'on convertira en WebP/AVIF au build.

## 7. Connexion ForêtMap (vérifié dans le code, pour J4)

- Départ : `https://foretmap.olution.info/api/auth/google/start?mode=student&return_origin=https://buildiot.olution.info`
  (`mode` accepte `student` (défaut), `teacher`, `staff` — `lib/authRouteHelpers.js`).
- Le retour n'est accepté que pour un hôte du registre produits partageant le domaine parent,
  et, si `FORETMAP_OAUTH_RETURN_ORIGINS` est définie, seulement s'il y figure (PR n° 856, fusionnée).
- Reste côté Oliv : `FRONTEND_ORIGINS` (CORS) et `FORETMAP_OAUTH_RETURN_ORIGINS` si définie.
- Bouton de connexion **masqué** tant que l'API d'avancement (J4) n'existe pas.

## 8. Répartition prévue des sous-agents

J1 : moi (données, CI, PDF, Souder). J2 : rédaction des fiches en lots par famille (Sonnet,
effort moyen), relecture par un agent Opus distinct (effort élevé). J3 : moi. J4 : PR séparée
sur ForêtMap. Tâches mécaniques : Haiku.
