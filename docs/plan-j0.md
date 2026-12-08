# Plan J0 — site buildiot (guides de soudure n3-universal rev 0.3.0)

Rédigé le 08/12/2026. Source lue : `oliviera999/n3_firmwires`, commit `cd64d8a` (07/12/2026),
dossier `hardware/n3-universal/exports/guide-soudure/`. Lecture seule.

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
│  ├─ guides/<profil>.yml      textes propres au profil, par étape (consignes, avertissements)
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

## 4. Écarts relevés entre les données et le produit visé

| # | Écart | Profils | Traitement proposé |
|---|---|---|---|
| 1 | Titre de l'étape 6 « Q7, Q12, U1 (boîtiers TO-220) » mais l'étape contient aussi **Q11** | ffp5cs 12 V | Titre d'étape calculé depuis les refs, ou correction dans le générateur de `n3_firmwires` (à faire par Oliv / session dédiée : je n'écris pas dans ce dépôt). |
| 2 | Étape 4 « Transistor Q8 et points de test » contient **LED5**, placement « proposé — à trancher » | ffp5cs 230 V et 12 V | Affiché comme point **à trancher** (`a-trancher.yml`), pas d'arbitrage silencieux. |
| 3 | **J2** placée à l'étape 5 « à confirmer par les guides » | n3pp, ffp5cs 230 V | Point **à trancher**. |
| 4 | Alimentation conditionnelle : n3pp « J2 ; J1 seulement en secours », ffp5cs 230 V « J1 **ou** J2 » | n3pp, 230 V | Question posée **une fois au départ** (avec « pas encore reçue ») ; la pièce non choisie sort de la liste. Avertissement d'origine conservé. |
| 5 | **C2** change de valeur selon le profil (100 µF/16 V ou 470 µF/16 V) | tous | Fiche par référence avec variante par profil ; la valeur affichée vient toujours de `etapes.json`. |
| 6 | **JP1** (cavalier d'alimentation) : position **2-3** (msp1, n3pp) ou **1-2** (ffp5cs) | tous | Rappel explicite à l'étape 8 et dans les contrôles du verrou de mise sous tension. |
| 7 | H1–H7 (trous de fixation) et TP1–TP4 (points de test) **absents du modèle 3D** | tous | Normal (pas de volume). En Explorer : repère dessiné à plat ou simple mention ; la CI tolère ces refs, liste fermée. |
| 8 | Borniers : modèle 3D de substitution (Phoenix MKDS-1,5, forme approchée **[à vérifier]**) ; DevKit en boîte simplifiée | tous | Mention dans Explorer et sur la fiche. |
| 9 | Les **textes des guides** (consignes, sécurité, conseils d'Olu, 8 marqueurs `[IMAGE …]`) ne sont **pas** dans `n3_firmwires` : ils sont dans les Docs claude.ai | tous | **Bloquant pour J1** : il me faut les liens des cinq Docs (et les fichiers du projet « Pcb ») pour les reprendre dans `data/guides/`. |
| 10 | `non_poses` : 26 à 62 emplacements non peuplés selon le profil | tous | Jamais proposés dans Souder ; visibles en gris dans Explorer. |
| 11 | `ordre_a_verifier` vide partout ; `poser_avant` renseigné (ex. D12 avant C1, JP1 avant Q7/U1) | tous | L'ordre de Souder respecte `poser_avant` ; la CI vérifie qu'aucune étape ne le viole. |

Chiffres des profils (tirés de `etapes.json`) : msp1 86 pièces, 12 polarisées, 21 touchant
l'alimentation ; n3pp 78 / 11 / 21 ; ffp5cs 230 V 96 / 12 / 22 ; ffp5cs 12 V 114 / 17 / 28.

## 5. Contrôles bloquants de la CI (`scripts/verifier.mjs`)

- `etapes.json` conforme au schéma attendu ; empreintes SHA-256 = `PROVENANCE.json`.
- Chaque pièce citée a une fiche (`pieces.yml`) et un type (`types.yml`) ; aucune fiche orpheline.
- Chaque ref (hors H*, TP*) existe comme nœud du GLB compressé.
- Aucun chiffre sans étiquette `[mesuré]` / `[simulé]` / `[estimé]` / `[à vérifier]` dans `data/`.
- Chaque `[IMAGE …]` du guide commun sans image est **listé** dans le rapport (pas ignoré).
- Chaque avertissement du guide d'origine (liste figée à l'import) se retrouve dans le site et le PDF.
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
