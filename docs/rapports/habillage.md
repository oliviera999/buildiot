> **Rapport figé (09/12/2026).** Rapport de fin du chantier de l'habillage (PR n° 7). Il n'est plus tenu à
> jour : les chiffres (pages des PDF, tests) et les demandes « à l'orchestrateur » décrivent l'état de ce
> jour-là. Ce qui restait ouvert est repris dans [`ETAT.md`](../../ETAT.md) (mise à jour du 01/01/2027). Le site
> d'aujourd'hui est décrit dans [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md). Les captures de `docs/captures/habillage/` datent du 09/12/2026 : elles
> montrent le site avant la page Composants, le glossaire et l'Explorer (« Explorer bientôt »). Le fichier
> `docs/orchestration.md` cité plus bas est aujourd'hui dans `docs/archives/2026-12-chantiers-paralleles/`.

# Rapport — chantier H : habillage « atelier n³ »

Branche `claude/habillage-atelier`, partie du socle `be420be`. PR en brouillon vers `main` (voir le message à l'orchestrateur).
**PDF inchangé** : mêmes pages (12, 23, 23, 24, 24), texte identique (`pdftotext`) et pages identiques au pixel (`pdftoppm`, 50 et 120 dpi) avant/après. `imprimer.css` n'a pas été touché.

## Point 0 : l'image « vide » de `/guide/msp1/`

**Cause établie : l'image n'est ni absente ni cassée, elle est illisible sur téléphone.**

- Playwright, 390 px, défilement lent puis attente de 3 s : les 25 images de la page de msp1 se chargent (HTTP 200, `naturalWidth` > 0). Aucune erreur, aucun 404. Le chargement différé (`loading="lazy"`) fonctionne, le `srcset` aussi, les `.webp` existent.
- Sous « Les points de test TP1 à TP4 » (en fait l'étape **4**, pas la 3), l'image `etape-4-q8-points-de-test` est une vue de toute la carte (1600 × 618) dont seules 5 pièces (Q8, TP1 à TP4) sont en couleur, le reste en gris. Réduite à 314 × 121 px sur téléphone, elle ressemble à une zone grise **vide** : les pièces colorées font moins de 10 px.
- Correctif (CSS seulement, `lib/rendu.mjs` non modifié) : sur écran de moins de 700 px, l'image garde une largeur lisible (720 px) et **défile d'un doigt** dans son cadre ; un appui l'ouvre toujours en grand (lien existant vers le `-1600.webp`). La légende de la photo le dit : « glisse pour voir tout, touche pour agrandir ».
- À corriger par l'orchestrateur dans `lib/rendu.mjs` (non bloquant) : `width="1600" height="618"` est écrit en dur pour toutes les images d'étape, alors que les vraies hauteurs varient (540, 593, 812, 1122…) : la page « saute » au chargement de ces images. Calculer la hauteur réelle (ou ne pas la fixer). L'attribut `sizes="(min-width: 900px) 860px, 100vw"` devrait aussi tenir compte des 720 px affichés sur téléphone.

### Tableau des images du site (390 px)

Pages de guide : toutes les images référencées. Mode Souder : l'image de chaque étape, étape par étape. « Affichée » = chargée et visible (176 images relevées, 0 non affichée).

| Page | Fichier | Affichée |
|---|---|---|
| /guide/msp1/ | /img/msp1/etape-0-ouverture-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-1-resistances-diodes-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-2-condensateurs-ceramiques-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-3-barrettes-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-4-q8-points-de-test-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-5-borniers-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-6-to220-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-7-electrolytiques-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /guide/msp1/ | /img/msp1/controles-800.webp | oui |
| /guide/msp1/ | /img/msp1/etape-1-a-reprendre-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-0-ouverture-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-1-resistances-diodes-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-2-condensateurs-ceramiques-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-3-barrettes-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-4-q8-points-de-test-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-5-borniers-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-6-to220-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-7-electrolytiques-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/controles-800.webp | oui |
| /guide/n3pp/ | /img/n3pp/etape-1-a-reprendre-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-0-ouverture-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-1-resistances-diodes-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-2-condensateurs-ceramiques-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-3-barrettes-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-4-q8-points-de-test-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-5-borniers-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-6-to220-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-7-electrolytiques-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/controles-800.webp | oui |
| /guide/ffp5cs-230v/ | /img/ffp5cs-230v/etape-1-a-reprendre-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-0-ouverture-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-1-resistances-diodes-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-2-condensateurs-ceramiques-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-3-barrettes-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-4-q8-points-de-test-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-5-borniers-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-6-to220-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-7-electrolytiques-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/controles-800.webp | oui |
| /guide/ffp5cs-12v/ | /img/ffp5cs-12v/etape-1-a-reprendre-800.webp | oui |
| /souder/msp1/ (étape 1) | /img/msp1/etape-1-resistances-diodes-800.webp | oui |
| /souder/msp1/ (étape 2) | /img/msp1/etape-2-condensateurs-ceramiques-800.webp | oui |
| /souder/msp1/ (étape 3) | /img/msp1/etape-3-barrettes-800.webp | oui |
| /souder/msp1/ (étape 4) | /img/msp1/etape-4-q8-points-de-test-800.webp | oui |
| /souder/msp1/ (étape 5) | /img/msp1/etape-5-borniers-800.webp | oui |
| /souder/msp1/ (étape 6) | /img/msp1/etape-6-to220-800.webp | oui |
| /souder/msp1/ (étape 7) | /img/msp1/etape-7-electrolytiques-800.webp | oui |
| /souder/msp1/ (étape 8) | /img/msp1/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /souder/n3pp/ (étape 1) | /img/n3pp/etape-1-resistances-diodes-800.webp | oui |
| /souder/n3pp/ (étape 2) | /img/n3pp/etape-2-condensateurs-ceramiques-800.webp | oui |
| /souder/n3pp/ (étape 3) | /img/n3pp/etape-3-barrettes-800.webp | oui |
| /souder/n3pp/ (étape 4) | /img/n3pp/etape-4-q8-points-de-test-800.webp | oui |
| /souder/n3pp/ (étape 5) | /img/n3pp/etape-5-borniers-800.webp | oui |
| /souder/n3pp/ (étape 6) | /img/n3pp/etape-6-to220-800.webp | oui |
| /souder/n3pp/ (étape 7) | /img/n3pp/etape-7-electrolytiques-800.webp | oui |
| /souder/n3pp/ (étape 8) | /img/n3pp/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 1) | /img/ffp5cs-230v/etape-1-resistances-diodes-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 2) | /img/ffp5cs-230v/etape-2-condensateurs-ceramiques-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 3) | /img/ffp5cs-230v/etape-3-barrettes-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 4) | /img/ffp5cs-230v/etape-4-q8-points-de-test-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 5) | /img/ffp5cs-230v/etape-5-borniers-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 6) | /img/ffp5cs-230v/etape-6-to220-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 7) | /img/ffp5cs-230v/etape-7-electrolytiques-800.webp | oui |
| /souder/ffp5cs-230v/ (étape 8) | /img/ffp5cs-230v/etape-8-devkit-cavaliers-entretoises-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 1) | /img/ffp5cs-12v/etape-1-resistances-diodes-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 2) | /img/ffp5cs-12v/etape-2-condensateurs-ceramiques-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 3) | /img/ffp5cs-12v/etape-3-barrettes-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 4) | /img/ffp5cs-12v/etape-4-q8-points-de-test-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 5) | /img/ffp5cs-12v/etape-5-borniers-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 6) | /img/ffp5cs-12v/etape-6-to220-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 7) | /img/ffp5cs-12v/etape-7-electrolytiques-800.webp | oui |
| /souder/ffp5cs-12v/ (étape 8) | /img/ffp5cs-12v/etape-8-devkit-cavaliers-entretoises-800.webp | oui |

Fichiers générés dans `_site/img/` mais **jamais affichés** nulle part (aucune page ne les référence) : les `…-polarite`, `…-a-reprendre` (sauf étape 1, utilisée par le guide), `carte-terminee` et `carte-terminee-dessus` de chaque profil. Détail : msp1/carte-terminee, msp1/carte-terminee-dessus, msp1/etape-1-polarite, msp1/etape-2-a-reprendre, msp1/etape-3-a-reprendre, msp1/etape-4-a-reprendre, msp1/etape-4-polarite, msp1/etape-5-a-reprendre, msp1/etape-6-a-reprendre, msp1/etape-6-polarite, msp1/etape-7-a-reprendre, msp1/etape-7-polarite, msp1/etape-8-a-reprendre, n3pp/carte-terminee, n3pp/carte-terminee-dessus, n3pp/etape-1-polarite, n3pp/etape-2-a-reprendre, n3pp/etape-3-a-reprendre, n3pp/etape-4-a-reprendre, n3pp/etape-4-polarite, n3pp/etape-5-a-reprendre, n3pp/etape-6-a-reprendre, n3pp/etape-6-polarite, n3pp/etape-7-a-reprendre, n3pp/etape-7-polarite, n3pp/etape-8-a-reprendre, ffp5cs-230v/carte-terminee, ffp5cs-230v/carte-terminee-dessus, ffp5cs-230v/etape-1-polarite, ffp5cs-230v/etape-2-a-reprendre, ffp5cs-230v/etape-3-a-reprendre, ffp5cs-230v/etape-4-a-reprendre, ffp5cs-230v/etape-4-polarite, ffp5cs-230v/etape-5-a-reprendre, ffp5cs-230v/etape-6-a-reprendre, ffp5cs-230v/etape-6-polarite, ffp5cs-230v/etape-7-a-reprendre, ffp5cs-230v/etape-7-polarite, ffp5cs-230v/etape-8-a-reprendre, ffp5cs-12v/carte-terminee, ffp5cs-12v/carte-terminee-dessus, ffp5cs-12v/etape-1-polarite, ffp5cs-12v/etape-2-a-reprendre, ffp5cs-12v/etape-3-a-reprendre, ffp5cs-12v/etape-4-a-reprendre, ffp5cs-12v/etape-4-polarite, ffp5cs-12v/etape-5-a-reprendre, ffp5cs-12v/etape-6-a-reprendre, ffp5cs-12v/etape-6-polarite, ffp5cs-12v/etape-7-a-reprendre, ffp5cs-12v/etape-7-polarite, ffp5cs-12v/etape-8-a-reprendre.
Les images « polarité » des étapes 1, 4, 6, 7 existent dans `source/n3u/` mais aucun texte de `data/guides/` ne les cite : à l'orchestrateur ou au chantier P de décider s'il faut les afficher.

## Fait

- **A. Papier ligné** : lignes tous les 32 px (`#e3dccd` sur `#f6f1e7`), marge rouge verticale, **fine (1 px) sur téléphone**, à 6 px du bord : elle ne rogne pas le texte (écran de 390 px et jusqu'à 1100 px). Les cartes blanches restent blanches. Écran seulement.
- **B. Photos « scotchées »** : cadre blanc, ombre douce, angle ±1° (alterné), ruban pâle, légende en italique = texte alternatif. À plat au survol, au focus et sous `prefers-reduced-motion`. **Pas d'angle pour les étapes 1, 4, 6 et 7** (voir « Décisions »). Classe `.photo` posée par `src/assets/js/habillage.js` : `rendu.mjs` n'a pas changé.
- **C. Olu dans Souder** : portrait « montre » ajouté (`src/assets/img/olu/montre.png`, 30 Ko) ; phrase d'étape en bulle (les encadrés `.olu` existants, restylés) ; petite bulle de 2 s après un lot posé (4 phrases fixes, tournantes, aucun texte généré) ; « Étape finie. Prochaine : N. » avec Olu qui montre du doigt ; jamais d'Olu sur les contrôles ni sous une alerte (voir « Décisions »).
- **D. Pièces en étiquettes** : références en Raleway 800 (`.lot`, `.puce`, `.ref-bascule`) ; pastille orange « Sens à respecter » ; pastille rouge avec éclair et « Touche à l'alimentation » ; pièce posée = coche verte + fond pâle du guide + bordure pleine + mot « posée » (pour lecteurs d'écran), dans le lot, dans « Déjà posées » et dans l'écran de départ ; « pas encore reçue » garde son barré gris ; **accroche fiches** : lien « Fiche » (≥ 44 px) si `d.pieces[ref].f` existe, rien sinon.
- **E. Accueil en couverture de carnet** : tranche à spirale, logo agrandi, Olu qui montre du doigt dans une bulle, titre conservé tel quel (`<h1>Guides de soudure de la carte n3-universal</h1>`), onglets Souder / Imprimer / Explorer, cinq tuiles à bande de couleur. **Explorer** : lien actif si une page d'URL `/explorer/` existe dans `collections.all`, sinon « bientôt » sans lien, **dans l'accueil et dans le menu de toutes les pages**. Les deux cas sont testés (le cas actif par un build d'essai dans un dossier temporaire hors du dépôt, rien n'est committé).
- **F. Cases et tableaux** : vraies `<input type="checkbox">` habillées (28 px, coche blanche sur la couleur foncée du guide) ; tableaux (traits `#ddd5c4`, entête sur fond papier, lignes alternées très pâles, défilement horizontal sur téléphone, atteignables au clavier) ; sommaire de carnet à l'écran (numéros en Raleway, points de conduite) : le texte lu du lien reste celui du HTML (la majuscule après le numéro n'est que visuelle), et les numéros de page du PDF ne changent pas.
- **Écran des contrôles, version sobre** : fond blanc, pas de papier ni de marge, pas d'angle, pas de ruban, pas d'Olu ; le panneau du verrou est le premier élément sous le titre.
- **Accessibilité** : axe-core (WCAG 2.2 AA + bonnes pratiques) : **0 violation** sur 11 pages × 2 largeurs ; Lighthouse : accessibilité **100** et bonnes pratiques 100 (accueil, guide msp1, guide commun, Imprimer, Souder). Outils lancés avec `npx` / hors dépôt : rien n'est ajouté à `package.json`. Cibles ≥ 44 px (≥ 56 px pour la pose, testé), `prefers-reduced-motion` respecté, rien ne repose sur la seule couleur (coche + mot « posée » ; éclair + mot « alimentation » ; pastille « Sens à respecter »).
- **Contrôle de CI** `scripts/controles/habillage.mjs` : décor d'écran uniquement dans `@media screen` (essai fait : une règle `rotate` hors `@media screen` fait échouer), images d'Olu ≤ 100 Ko, `montre.png` présent, titre de l'accueil exact, Explorer sans lien mort, aucune ressource externe dans le CSS, la page de guide (base du PDF) ne charge pas `souder.css`.
- **Tests** `tests/habillage.test.mjs` (18 tests) : bulles d'Olu (apparition, disparition après 2 s, absentes des contrôles, des alertes et des pièces d'alimentation), étape finie, états des pièces, fiches, vue sobre, cibles tactiles, angles, papier ligné, cases, tableaux, sommaire, accueil, Explorer actif/« bientôt ». `tests/souder.test.mjs` reste vert.
- **Captures** (clair, 390 et 1280 px) dans `docs/captures/habillage/` : `avant-*`, `abf-*` (après A, B, F), `final-*` (après D, C, E, avec en plus lots et contrôles du mode Souder). Toutes < 300 Ko.

## Pas fait / limites

- **Thème sombre « établi »** de la maquette (style e) : non repris, la mission ne le demandait pas et les captures sont « en clair seulement ». Le mode Souder garde ses gros boutons et sa barre d'avancement, dans la charte claire du carnet.
- Les boutons de pose du mode Souder n'ont pas de variante « une pièce, un geste » comme la maquette : le comportement (un appui par lot) ne devait pas changer.
- Les photos « à venir » (`.a-venir`) restent des emplacements « Photo à venir » : aucune image fabriquée.

## Décisions prises (Oliv dort)

1. **Pose « montre »** : `n3_firmwires` (`hardware/n3-universal/exports/guide-soudure/olu/`) n'a pas de pose « montre » : il a `olu-point.png` (corps entier, 256 × 256, trait différent des portraits du site). Le portrait déjà publié `point.png` et l'image `olu-montre.jpg` de la maquette sont **la même pose** (écart moyen de 2,5/255). J'ai donc fabriqué `montre.png` à partir de `olu-montre.jpg` de la maquette (240 × 298, 30 Ko), pour rester cohérent avec les six portraits. Si Oliv préfère la pose corps entier de `n3_firmwires`, remplacer ce seul fichier.
2. **Pas d'angle sur les étapes 1, 4, 6 et 7** (pas seulement 1 et 4) : ce sont les quatre étapes dont `etapes.json` fournit une image « polarité » (pièces polarisées annotées : broche 1 en orange, légende « pièce polarisée, sens imposé »). Sélecteur CSS sur le nom de fichier (`a.image-etape[href*="/etape-N-"]`).
3. **« Quand une alerte est affichée »** = quand le bandeau jaune « à vérifier / à trancher » est affiché pour l'étape courante (ou que le navigateur ne garde pas l'avancement). Les nouvelles bulles d'Olu (lot posé, étape finie) sont alors masquées. Les encadrés d'Olu qui existent déjà dans les textes (consignes, sécurité) **restent toujours visibles** : les masquer reviendrait à atténuer un avertissement. Pas de bulle réjouie non plus quand le lot posé touche à l'alimentation.
4. **Contraste** : la couleur de la charte reste sur les bandes, bordures et pastilles ; les **aplats avec texte** (boutons pleins, onglet actif, pastille d'étape) utilisent une teinte un peu plus foncée quand le texte est blanc (commun `#00826d` au lieu de `#008b74`, msp1 `#2677ad` au lieu de `#2980b9`), car le blanc sur les couleurs de la charte donnait 4,24 et 4,3 : sous le seuil AA de 4,5. Les cases cochées utilisent la couleur « foncée » du guide.
5. **Écran des contrôles** : les cases n'y sont pas inclinées (écran sobre) ; l'inclinaison de −2° n'existe que pour la classe `.coche` (réservée) et pour les cases imprimées `.case` des guides.
6. **Contrôles « bloqués »** : l'`opacity: .6` (contraste 2,9) est remplacée par un fond gris clair, un trait gauche en pointillés et un texte plus sobre (contraste conforme).
7. `habillage.js` est un nouveau fichier (JS d'affichage, chargé par `base.njk`) : légendes des photos, numéros du sommaire en Raleway, `role="note"` sur les encadrés d'Olu (ils étaient des « landmarks » `aside` imbriqués), tableaux atteignables au clavier. WeasyPrint n'exécute pas de JavaScript : le PDF ne peut pas être touché.

## Relecture indépendante (sous-agent Opus, effort high) et suites

La relecture n'a trouvé aucun point bloquant. Corrections appliquées :

- **Bulle d'Olu et avertissements** (important) : la petite bulle (fixe, en bas à gauche) pouvait recouvrir « Touche à l'alimentation » ou l'encadré « Sens » pendant ses 2 s. Maintenant, une fois l'écran remis à jour, `souder.js` vérifie qu'elle ne recouvrirait aucune pastille, aucun encadré « Sens » ni bandeau jaune : sinon, pas de bulle. Test dédié (bulle mesurée dans la page, aucun recouvrement).
- **Écran des contrôles** (important) : ma règle « sobre » avait effacé la bande de gauche (verte quand le contrôle est fait, pointillée quand il est bloqué). Rétablie, avec test.
- **Tests liés à Explorer** (important) : deux tests auraient échoué dès la fusion du chantier X (dossier `src/explorer/` déjà présent, libellé « bientôt » imposé). Ils s'adaptent maintenant à la présence de la page.
- Ruban de la photo entier sur téléphone ; légende de photo qui tient dans son cadre ; tableaux : défilement seulement pour ceux de 4 colonnes ou plus ; texte du sommaire identique au HTML (séparateur « : » conservé pour les lecteurs d'écran) ; légende du mode Souder = texte alternatif ; zone `role="status"` permanente pour annoncer « Étape finie. Prochaine : N. » ; message d'Olu effacé quand `avancement:maj` remplace l'état ; texte pour lecteur d'écran des liens de « Imprimer » ; test des 2 s mesuré dans la page (plus de dépendance à la vitesse de la machine) ; contrôle de CI élargi (ruban, marge, menu d'une page de guide, chaînes dans le CSS).

Retenu tel quel, à valider par Oliv :

- **Images annotées de polarité (étapes 1, 4, 6, 7) sur téléphone** : elles restent droites mais défilent d'un doigt dans leur cadre (c'est le correctif du point 0 ; sans lui elles sont illisibles). Aucune partie n'est perdue, mais « sans rognage » n'est vrai qu'en faisant défiler.
- **Phrase d'étape d'Olu** : elle est placée après l'image de l'étape, pas au-dessus du titre, pour que la première pièce à poser reste haute sur l'écran. Elle reste affichée même sous un bandeau jaune (ce sont des consignes et des avertissements existants).
- **Cases inclinées** : il n'y en a aucune de visible (les seules vraies cases sont sur l'écran des contrôles, sobre, donc droites).

Demandes de l'orchestrateur prises en compte :

- **C8 et C9** (vue Contrôles, mode Souder) : la phrase devient « Fais maintenant C8 (sans DevKit), puis C9 (avec le DevKit), dans l'ordre : carte branchée, sous la surveillance d'un adulte. » Rien d'autre n'est atténué.
- **Menu Explorer** : `aria-current="page"` quand `mode == 'explorer'` (déjà en place dans `base.njk`).
- Socle `d1b1b0d` fusionné (fusion, pas de rebase).
- `src/assets/js/habillage.js` est un fichier nouveau : à ajouter au tableau de propriété de `docs/orchestration.md` (chantier H).

## Points pour Oliv

- Regarder sur téléphone : (1) l'accueil ; (2) l'écran Souder d'une étape (bulle d'Olu de l'étape, pastilles, bulle de 2 s, « Étape finie ») ; (3) l'écran du verrou (blanc, sobre) ; (4) une image d'étape dans un guide (elle défile d'un doigt).
- La pose « montre » (décision 1) et les quatre phrases fixes des petites bulles (« Bien joué ! », « Une de plus de posée. », « Et hop, la suivante ! », « Beau travail. ») sont à valider ; ce sont des textes fixes dans `src/assets/js/souder.js`.
- La phrase d'Olu de l'accueil (« Par ici : choisis ton mode, je te montre la suite. ») est dans `src/index.njk`.

## Fichiers hors périmètre : à changer par l'orchestrateur

- `lib/rendu.mjs` : (a) `<aside class="olu">` devrait être `<div class="olu" role="note">` (corrige l'alerte axe « landmark » à la source ; en attendant `habillage.js` pose le rôle) ; (b) hauteur d'image réelle au lieu de `height="618"` en dur, et `sizes` adapté (point 0) ; (c) si possible, classe `photo` et `<figcaption>` produits à la fabrication plutôt que par JavaScript.
- `tests/souder.test.mjs` : **non modifié par H**. J'avais d'abord ajouté une attente (course sur le socle) ; l'orchestrateur a corrigé le socle (`d1b1b0d`), j'ai fusionné son commit et gardé sa version du test, avec l'attente de 5 s.
- `eleventy.config.js` / `package.json` (chantier X) : rien demandé.
- `ETAT.md` / `README.md` : mentionner le chantier H une fois fusionné (accueil en couverture, Olu dans Souder).
