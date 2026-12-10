# État du chantier buildiot

_Dernière mise à jour : 09/12/2026 (nuit). J2, J3, l'habillage et J4 ont été faits en sessions
parallèles, chacun dans sa PR en brouillon. **Oliv fusionne dans l'ordre ci-dessous.**_

## Ordre de fusion

Chaque PR a été vérifiée seule (CI verte), puis toutes ensemble dans cet ordre, dans une copie de
travail : fusions sans conflit, build, 5 PDF, `verifier` 0 erreur 0 avertissement, 64 tests
navigateur sur 64.

| # | PR | Chantier | Contenu |
|---|---|---|---|
| 1 | n° 3 | socle (orchestrateur) | Règles de propriété des fichiers, consignes des sessions, tests navigateur dans la CI, CSP finale, hauteur réelle des images d'étape |
| 2 | n° 4 | P — relecture de polarité | 35 marques relues, D9 corrigée, ordre C1–C7 puis C8–C9 |
| 3 | n° 5 | F — fiches pièces (J2) | 374 fiches à deux niveaux, `/piece/…` |
| 4 | n° 7 | H — habillage « atelier n³ » | Carnet, photos scotchées, Olu dans Souder, écran des contrôles sobre |
| 5 | n° 6 | X — Explorer (J3) | Vue 3D par profil |
| 6 | ForêtMap n° 858 | C — API de comptes (J4) | À fusionner **avant** la n° 8. Brouillon : la CI de ForêtMap ne part qu'au passage « Ready for review » ; attendre qu'elle soit verte |
| 7 | n° 8 | C — comptes et avancement (J4) | Connexion par ForêtMap, avancement synchronisé |

Après la fusion d'une PR, GitHub peut demander de mettre la suivante à jour avec `main`
(bouton « Update branch ») : c'est sans conflit.

## Fait

- **J0 — Plan** ([`docs/plan-j0.md`](docs/plan-j0.md)) : PR n° 1 fusionnée. PR ForêtMap n° 856
  (retour Google vers `buildiot.`) fusionnée.
- **J1 — Souder + Imprimer** : PR n° 2 fusionnée ; première publication sur la branche `site`
  réussie.
  - Touches comptées (`npm run chrono`) : msp1 41, n3pp 41, ffp5cs 230 V 43, ffp5cs 12 V 55.
  - PDF : commun 12 pages, msp1 et n3pp 23, ffp5cs 24 chacun.
- **Relecture de polarité** (PR n° 4, rapport `docs/rapports/relecture-polarite.md`) :
  - 35 marques relues contre le KiCad : 30 concordent, 3 sont corrigées, 2 sont à vérifier sur
    la carte.
  - **D9 (ffp5cs 12 V)** : la carte ne porte **pas de K**. Elle a un cercle autour de la cathode
    et un A côté anode.
    - Les cases sont réécrites.
    - Le point `d9-repere` s'affiche en bandeau jaune.
  - Ordre des contrôles, écrit dans les cinq guides sans retirer un mot de sécurité :
    - C1 à C7 carte débranchée ;
    - puis C8 et C9 carte branchée, sous la surveillance d'un adulte.
  - Cinq erreurs relevées par F sont corrigées : A1 « 25,4 mm », R58, Q11, « bornier J1 » en
    n3pp, C8 TP3.
- **J2 — Fiches pièces** (PR n° 5, rapport `docs/rapports/fiches.md`) :
  - 374 fiches (une par pièce et par profil, 231 textes) : texte court, puis « Pour aller plus
    loin » ;
  - les pièces d'alimentation reprennent l'avertissement du guide mot pour mot ;
  - contrôle bloquant : aucun chiffre électrique sans étiquette ;
  - lien « Fiche » dans Souder.
  
  Le « Reporté à J2 » de J1 est réglé.
- **Habillage « atelier n³ »** (PR n° 7, rapport `docs/rapports/habillage.md`) :
  - accueil en couverture de carnet, avec Olu qui montre du doigt ;
  - papier ligné et photos « scotchées » (les étapes à repères de polarité restent droites) ;
  - Olu dans Souder (pose « montre ») ;
  - pièces en étiquettes ;
  - écran des contrôles sobre : fond blanc, sans Olu.
  
  Vérifié : PDF identique au pixel, axe 0 violation, Lighthouse accessibilité 100.
- **J3 — Explorer** (PR n° 6, rapport `docs/rapports/explorer.md`) :
  - `/explorer/<profil>/` (model-viewer 4.4.0 servi par le site) ;
  - toucher une pièce affiche sa référence, son rôle, son étape et son sens ;
  - surbrillance par étape ;
  - repli lisible sans WebGL.
  - Modèles meshopt : 3,1 à 3,4 Mo, ≈ 0,47 Mo en gzip `[mesuré]`. Le dépôt grossit d'environ
    13 Mo.
- **J4 — Comptes** (PR n° 8 et ForêtMap n° 858, rapport `docs/rapports/comptes.md`) :
  - connexion facultative par ForêtMap (Google, double authentification saisie sur le site) ;
    aucun jeton dans l'URL : jeton d'1 h gardé en mémoire ;
  - avancement synchronisé entre appareils (le plus récent gagne), page `/compte/cartes/` pour
    les profs ;
  - l'API n'est appelée que depuis `https://buildiot.olution.info` ; sans compte ou sans API,
    le bouton est masqué et tout marche comme avant ;
  - côté ForêtMap : migration 408, routes `/api/buildiot/*`, jetons isolés du reste de l'API
    et de G&L.

- **Précis ou tolérant** (rapport `docs/rapports/tolerances.md`) : suite de la PR n° 135 de
  `n3_firmwires` (tolérances des résistances et condensateurs, tableau des bagues) :
  - réimport des données de la carte (`etapes.json` + planche `couleurs-resistances.svg`) ;
  - la plage et la classe (précis / tolérant, en texte et en couleur) s'affichent à côté de la valeur
    dans les fiches, la liste des pièces, le mode Souder et l'Explorer ;
  - 91 textes de fiches (résistances et condensateurs) : plage entre parenthèses et pourquoi la valeur
    est précise ou tolérante ;
  - tableaux des guides : plage entre parenthèses dans la colonne Valeur, paragraphe « Précise ou
    tolérante ? » dans le guide commun et dans chaque guide de profil ;
  - contrôle bloquant : la plage des données est dans la fiche et dans le guide du profil.

- **Tolérances partout + page Composants** (rapport `docs/rapports/tolerances.md`, suite) :
  - plage et classe (précis / tolérant) dans « Avant de commencer », « À reprendre », « Déjà posées »,
    les fiches, « Voir aussi », Souder, l'Explorer et la colonne « À reprendre » de la vue enseignant ;
  - alternatives (bonne / correcte / limite) déduites de la plage, partout où la tolérance s'affiche ;
  - `/composants/` : synthèse de tous les composants des cartes choisies (une de chaque par défaut),
    filtres (famille, précis ou tolérant, texte, ce qui manque), stock personnel gardé dans le
    navigateur, export CSV ;
  - correction d'un défaut de la PR n° 9 : « Toute valeur de 4 convient » (plage coupée à la virgule
    décimale) dans 32 fiches de résistances.

- **Alternatives pour toutes les pièces, repliées par défaut** : diodes (1N5822, 1.5KE, BAT85, 1N4744A),
  transistors, régulateur, LED, borniers, barrettes et DevKit ont leurs alternatives (niveaux bonne /
  correcte / limite / à éviter, source : `COMMANDE.md` et `achats/prix.py` de `n3_firmwires`, sinon
  `[à vérifier]`) ; partout, « Alternatives » est un bloc à déplier au clic (page Composants : bouton
  « Déplier les alternatives »). Pas d'alternative pour M3, points de test et jack.

- **Glossaire** (rapport `docs/rapports/glossaire.md`) :
  - 232 termes en 13 rubriques (`data/glossaire/*.yml`), 3 niveaux (une phrase, « Pourquoi ça compte », « Pour aller plus loin ») ;
  - **clic sur un mot = définition sur la page en cours**, sans changement de page (volet bas sur téléphone, carte sous le mot
    sur grand écran, Échap, renvois « Voir aussi » et « Retour ») ; repli vers `/glossaire/#mot` sans JavaScript ;
  - 177 termes liés automatiquement dans tout le contenu des pages : guides, fiches, Souder, Explorer (texte inchangé, avertissements de sécurité à l'identique) ;
  - index des références généré depuis les données de la carte ; contrôle bloquant (aucun chiffre sans étiquette) ; tests navigateur.

## À faire par Oliv

1. **Fusionner** dans l'ordre ci-dessus.
2. **ForêtMap, variables du serveur** (J4), après la fusion de la n° 858 :
   - `FRONTEND_ORIGINS=https://buildiot.olution.info` (elle est vide aujourd'hui) ;
   - `FORETMAP_OAUTH_RETURN_ORIGINS` : si elle existe, y ajouter `,https://buildiot.olution.info` ;
     sinon ne rien faire ;
   - redémarrer l'application. Tant que ce n'est pas fait, la console du navigateur montre un
     refus CORS sur buildiot, sans gêne pour les élèves.
3. **cPanel** :
   - créer le clone sur la branche `site` et la tâche planifiée ([README](README.md#publication)) ;
   - faire pointer `buildiot.olution.info` vers ce dossier ;
   - après la première publication, vérifier la compression des modèles 3D :
     `curl -sI -H 'Accept-Encoding: gzip' https://buildiot.olution.info/modeles/n3u-msp1.glb`.
4. **Sur téléphone** : l'accueil, Souder (étape, bulle d'Olu, verrou), une image d'étape dans un
   guide, `/explorer/msp1/`, une fiche pièce, la connexion.
5. **Sur la première carte reçue** (rapport de P) :
   - D9 : un cercle et un A, pas de K ; corps en verre ou en plastique noir ?
   - broche centrale du jack J2 dans le trou carré (au multimètre) ;
   - côté cathode de LED5 : pastille carrée, bord plat du cercle ;
   - brochage C B E de Q8 sur la fiche du lot acheté.

## À trancher (Oliv)

- **ffp5cs, téléversement** : `ALIMENTATION.md` §10.6 demande d'ôter JP1 avant de brancher l'USB.
  Les guides n'en parlent pas ; la fiche R24 le signale.
- **D8** : faut-il accepter la P6KE18A à la place de la 1.5KE18A ? `COMMANDE.md` l'accepte.
- **ffp5cs 12 V sur batterie** : faut-il poser LED5 ? Le chauffage J41 est-il permis ?
  `ALIMENTATION.md` et le README de la carte le déconseillent ; le guide n'en dit rien.
- **Vocabulaire des MOSFET** : « conduit / bloqué » partout ?
- **ffp5cs 230 V, C9** : la ligne « USB en même temps : permis seulement si JP22 est sans
  cavalier » peut se lire comme une permission. Faut-il la reformuler ?
- **Olu dans Souder** : valider la pose « montre » et les quatre phrases fixes des petites bulles
  (`src/assets/js/souder.js`).
- **Coquille probable** dans les quatre guides de profil : « J'ai **reposé** la languette » →
  « posé ».
- **Toujours en attente** :
  - JP22 (mesure du bloc 5 V) ;
  - ordre des broches de l'OLED sur J13 ;
  - liste des pièces d'alimentation ;
  - ordre de mise sous tension du 12 V (`[RELIRE OLIV]`).
- **Divers** : licence du dépôt, audience de l'application Google, étiquette `[calculé]` (à
  garder ?).
- **Marqueurs `[IMAGE …]` et `[PHOTO …]`** : affichés « à venir » ; à fournir ou à retirer.

## À trancher, côté glossaire (Oliv)

- **parqué / ôté / sans cavalier** : le glossaire distingue « sans cavalier (ôté) » et « parqué en 2-3 » (JP1 de msp1 et n3pp).
  Confirmer. Le guide commun écrit « parké » au contrôle C8 : coquille probable.
- **réservoir ou tampon** : le glossaire retient « réservoir » (mot des guides).
- **H5** : absent des trous de fixation (H1 à H4, H6, H7) dans les données de la carte : voulu ?
- **Étiquette `[calculé]`** : à garder ? (déjà ouverte plus haut)
- **Noms de signaux** (LDO_IN, VIN_RAW, VBAT_DIV, ADC_E_IN…) : intitulés repris des fiches, à valider.
- Interface réelle du mode Souder (lots, verrou, « Pas encore reçue ») : les définitions ont été écrites d'après les guides ;
  à relire sur téléphone.

## À signaler à `n3_firmwires` (puis réimport ici)

- D9 : retirer « repère K sérigraphié » de `orientation.marque`.
- `poser_avant` des canaux de relais : R2 → JP6 (et non JP5), R31 → JP10 (et non JP9).
- J12 sur msp1 : les données disent « LDR déportée », le guide et `generate.py` « humidité du
  sol ».
- C2 sur msp1 : la note de `tolerances.py` dit « 3V3 à 2,9 V avec 470 µF », la fiche C2 dit 3,05 à
  3,10 V (boost à 5,2 V) et 2,97 V (boost à 5,1 V) `[simulé]` : à aligner côté `n3_firmwires`.
- Après correction : `node scripts/importer-n3u.mjs ../n3_firmwires` (ajouter `--glb-seulement`
  pour ne refaire que les modèles 3D, ou `--accepter-etapes` quand seuls des champs ont été ajoutés
  aux `etapes.json` et que les guides n'ont pas à être relus).

## Laissé de côté

- Images « polarité » et « à reprendre » de `etapes.json` : versionnées mais affichées nulle
  part. À montrer dans Souder ou dans les fiches, ou à ignorer.
- Thème sombre « établi » : non demandé.
- `<aside class="olu">` garde son nom : le filtre `olus` en dépend. `habillage.js` lui pose
  `role="note"`.

## Jalons

| Jalon | État |
|---|---|
| J0 Plan | ✅ fusionné |
| J1 Souder + Imprimer | ✅ fusionné |
| J2 Fiches pièces | ✅ PR n° 5, à fusionner |
| J3 Explorer | ✅ PR n° 6, à fusionner |
| Habillage « atelier n³ » | ✅ PR n° 7, à fusionner |
| J4 Comptes (ForêtMap) | ✅ PR ForêtMap + PR buildiot, à fusionner |
| J5 Recette et ouverture | après les tests à l'établi |
