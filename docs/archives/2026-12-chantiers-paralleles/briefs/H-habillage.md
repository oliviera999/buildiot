> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Chantier H — Habillage « atelier n³ » du site buildiot

Branche à pousser : `claude/habillage-atelier` (demandée par Oliv). Fichiers à toi, voir `docs/orchestration.md` :
- `src/assets/css/site.css`, `src/assets/css/souder.css` ;
- `src/index.njk`, `src/_includes/base.njk` ;
- `src/souder/profil.njk`, `src/souder/index.njk`, `src/assets/js/souder.js` ;
- `src/imprimer/index.njk` ; `src/guide/guide.njk` (habillage écran seulement) ;
- `src/assets/img/olu/` ;
- `tests/habillage*.test.mjs`, `docs/rapports/habillage.md`.

**`src/assets/css/imprimer.css` ne t'appartient pas et ne change pas.**

## Mission (rédigée par Oliv, adaptée au travail en parallèle)

Le site existe et fonctionne. Ta mission : le rapprocher de la maquette « carnet n³ » (style d) et, pour le mode Souder, de la maquette « établi » (style e), sans toucher aux données ni au PDF.

**Où trouver les choses**
- Maquette de référence : l'artefact « Guides de soudure : styles », https://claude.ai/code/artifact/23f4b4b9-b6f5-4fa1-ae3b-5d9d38342c03 (outil `read_artifact` du connecteur claude-artifacts ; fichier `index.html`, onglets `#carnet` et `#etabli`).
  - Lis les blocs `/* (d) carnet de terrain */` et `/* (e) établi */`, ainsi que les fonctions `rD` et `rE`.
  - Les images de la maquette sont dans `img/` du même artefact (`list_files` / `read_file`).
  - Si l'artefact est illisible, travaille d'après la description ci-dessous et note-le dans ton rapport.
- Le site publié est la branche `site`, produite par la CI : ne la modifie jamais à la main. Les sources sont dans ce dépôt, à partir du commit fourni.
- Charte : Cabin et Raleway. Une couleur par guide :

  | Guide | Couleur |
  |---|---|
  | commun | #008B74 |
  | msp1 | #2980B9 |
  | n3pp | #F39C12 |
  | ffp5cs 230 V | #FF6300 |
  | ffp5cs 12 V | #8E44AD |

  Le jaune est réservé à « à vérifier », le rouge au verrou.

**Règles non négociables**
1. Une PR en brouillon. Jamais de push sur `main` ni sur `site`. Oliv fusionne.
2. Le PDF et `imprimer.css` ne changent pas. Tout décor (papier ligné, rubans, angles, ombres) est limité à l'écran (`@media screen` ou classes absentes de l'impression). Vérifie que le PDF régénéré a le même nombre de pages pour les cinq guides : 12, 23, 23, 24, 24. Compare-le avec `pdftoppm` : aucun décor d'écran visible.
3. Les données (étapes, pièces, textes, valeurs) ne changent pas. Seuls le CSS, les gabarits et un peu de JS d'affichage changent.
4. Accessibilité :
   - contraste AA ;
   - cibles tactiles d'au moins 44 px, et d'au moins 56 px pour les boutons de pose du mode Souder ;
   - `prefers-reduced-motion` respecté ;
   - rien qui ne s'appuie que sur la couleur : une pièce posée a aussi une coche, une pièce d'alimentation a aussi l'éclair et le mot.
5. Polices hébergées sur le site. La CSP (voir `deploy/.htaccess`, à ne pas modifier) reste valable : pas de script ni de style venant de l'extérieur.
6. Alpine.js et le comportement du mode Souder ne régressent pas : stockage par numéro de carte, verrou, « À reprendre », écoute de `avancement:maj`. Ne renomme ni les attributs `data-*` ni les clés de stockage. `tests/souder.test.mjs` reste vert. Adapte ses sélecteurs seulement si ton habillage les change, sans affaiblir ce qu'il vérifie.
7. Chaque chiffre affiché garde son étiquette ([mesuré], [simulé], [estimé], [à vérifier]). Les pastilles `.preuve` et `mark.a-verifier` restent visibles.
8. Une photo manquante reste une `.a-venir` (« Photo à venir ») : ne fabrique jamais une image de carte.

**Point 0 : l'image vide.** Dans `/guide/msp1/` (étape 3, sous « Les points de test TP1 à TP4 »), une zone d'image s'affiche vide à l'écran.
- Ouvre la page dans Playwright, fais défiler, attends 3 s.
- Établis la cause : chargement différé (`loading="lazy"`), `srcset` cassé, fichier absent ou `.webp` introuvable.
- Le rendu des images est fait par `lib/rendu.mjs`, qui appartient à l'orchestrateur. Si la cause est là, ne modifie pas ce fichier : corrige par CSS ou gabarit si c'est possible. Sinon, décris le correctif exact dans ton rapport et dans le message à l'orchestrateur, qui l'appliquera.
- Fais le tableau des images du site : page, fichier, affichée oui ou non.

**Travaux**
- **A. Papier ligné.**
  - Reprends le fond de la maquette : lignes de cahier tous les 32 px, `#e3dccd` sur `#f6f1e7`, et la marge rouge verticale à gauche.
  - La marge reste visible aussi sur téléphone (aujourd'hui elle n'apparaît qu'à partir de 900 px), mais fine, sans rogner le texte.
  - Les cartes blanches (`.carnet`, `.lot`, `.section-guide`) restent blanches par-dessus.
  - Écran seulement.
- **B. Photos « scotchées ».**
  - Classe `.photo` pour les `.image-etape` : cadre blanc, ombre douce, angle de ±1°, bande de ruban jaune pâle en haut, légende en italique en bas (le texte alternatif sert de légende).
  - L'angle disparaît au survol, au focus et sous `prefers-reduced-motion`.
  - Pas d'angle sur les images qui portent des annotations de polarité (étapes 1 et 4) : elles restent droites et sans rognage.
  - Si tu as besoin d'une classe dans le HTML produit par `lib/rendu.mjs`, préfère un sélecteur CSS sur la structure existante. Sinon, signale-le à l'orchestrateur.
- **C. Olu dans le mode Souder.** Utilise les portraits existants (`/img/olu/`) **et ajoute la pose « montre » (montre du doigt), demandée par Oliv** :
  - prends-la parmi les poses d'Olu de `n3_firmwires`, en lecture seule (ajoute le dépôt avec `add_repo` en accès `read`, cherche le dossier `olu` sous `hardware/n3-universal/`) ;
  - réduis-la au format des autres portraits (240 × 298 environ), à moins de 100 Ko ;
  - nomme-la `src/assets/img/olu/montre.png` ;
  - si aucune pose « montre » n'existe, prends « point » et dis-le.

  Ensuite, dans le mode Souder :
  - en tête de chaque étape, sa phrase d'étape (déjà dans les données : les encadrés `.olu` extraits par le filtre `olus`) dans une bulle, comme `.olu` du guide ;
  - quand un lot est posé : une petite bulle brève (3 à 4 variantes fixes, pas de texte généré), qui disparaît seule après 2 s ;
  - quand une étape est finie : Olu montre du doigt (`olu-montre`), avec « Étape finie. Prochaine : N. » ;
  - jamais d'Olu sur l'écran du verrou et des contrôles avant mise sous tension, ni quand une alerte est affichée : le verrou doit rester ce qu'on voit en premier.
- **D. Pièces en étiquettes.** Dans le mode Souder (`.lot`, `.puce`, `.ref-bascule`) :
  - la référence est en Raleway 800 ;
  - pastille orange « sens à respecter » pour les pièces polarisées (reprends `.lot.polarise`) ;
  - éclair rouge et mot « alimentation » pour celles qui touchent à l'alimentation (reprends `.lot.alim`) ;
  - une fois posée : coche verte, fond pâle de la couleur du guide, bordure pleine ;
  - l'état « pas encore reçue » garde son barré gris actuel ;
  - **accroche fiches** : si `d.pieces[ref].f` existe (adresse fournie par le chantier « fiches »), affiche un lien « Fiche » vers cette adresse. N'invente pas l'adresse quand `f` est absent.
- **E. Accueil en couverture de carnet.** Refais `src/index.njk` :
  - logo n³ plus grand, Olu qui montre du doigt ;
  - titre « Guides de soudure de la carte n3-universal » conservé **tel quel** : une vérification de déploiement le recherche ;
  - puis trois onglets de mode : Souder, Imprimer, Explorer ;
  - **Explorer** : actif (lien vers `/explorer/`) si une page d'URL `/explorer/` existe dans `collections.all` (le chantier « Explorer » la crée en parallèle), sinon marqué « bientôt », sans lien mort. Même règle pour le menu de `base.njk`. Teste les deux cas ; pour le cas actif, crée une page factice dans un dossier temporaire hors du dépôt, ou utilise une variable de test, sans la committer ;
  - les cinq tuiles de guides gardent leur bande de couleur.
- **F. Cases et tableaux.**
  - Cases à cocher personnalisées comme dans la maquette : carrées, 24 à 30 px, légèrement inclinées, coche blanche sur la couleur du guide. Garde la vraie `<input type="checkbox">` (clavier, lecteur d'écran).
  - Tableaux : traits fins `#ddd5c4`, entête sur fond papier, pas de gros aplat beige, lignes alternées très pâles, défilement horizontal sur téléphone sans casser la page.
  - Sommaire du guide : à l'écran, une table des matières de carnet (numéros en Raleway, points de conduite), pas une liste de liens soulignés. Les numéros de page du PDF ne changent pas.
- **Écran des contrôles avant mise sous tension : version sobre.** Sur cette vue seulement, et dans le panneau du verrou : fond blanc, pas de papier ligné, pas d'angle, pas de ruban, pas d'Olu. Le verrou rouge est le premier élément visible.

**Déroulé (Oliv n'est pas disponible, ne t'arrête pas)**
1. Point 0.
2. A, B, F.
3. D, puis C, puis E.

À chaque étape, fais des captures avant/après de l'accueil, d'un guide et du mode Souder, sur téléphone (390 px) et ordinateur (1280 px), en clair seulement. Mets-les dans `docs/captures/habillage/` : PNG ou WebP, chaque fichier sous 300 Ko.

**Vérifications avant la PR**
- Tests (`tests/habillage.test.mjs`) pour le JS nouveau : bulles d'Olu (apparition puis disparition après 2 s, absentes de la vue Contrôles), états des pièces.
- Playwright, pour chaque profil : Souder carte 7 (parcours d'une étape complète avec une pièce « pas reçue »), verrou ouvert puis fermé, rechargement (état conservé).
- Lighthouse ou équivalent : accessibilité ≥ 95 sur l'accueil, un guide et un écran Souder. Chromium est à `/opt/pw-browsers/chromium` ; sinon, axe-core en devDependency épinglée. Note : `package.json` appartient au chantier « Explorer ». Si tu as besoin d'une dépendance, n'en ajoute pas et utilise un outil lancé par `npx` sans l'enregistrer, ou demande-le dans ton rapport.
- PDF régénéré : même nombre de pages pour les cinq guides, aucun décor d'écran visible.
- Poids : aucune nouvelle image de plus de 100 Ko (hors captures). Polices inchangées.
- **Relecture finale par un second agent qui n'a pas écrit le code** : sous-agent `Agent`, avec `model: "opus"` et `effort: "high"`, en lecture seule, contre la liste des règles 1 à 8 ci-dessus et les travaux A à F. Applique ses corrections justifiées.

**Description de PR** : la liste A à F avec ce qui est fait ou non, les captures avant/après (liens vers les fichiers de la branche), le résultat du point 0 et la mention « PDF inchangé ».
