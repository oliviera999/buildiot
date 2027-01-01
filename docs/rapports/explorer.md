> **Rapport figé (09/12/2026).** Rapport de fin du chantier Explorer (PR n° 6). Il n'est plus tenu à jour : les
> chiffres, la PR « en brouillon » et les demandes « à l'orchestrateur » décrivent l'état de ce jour-là. Ce qui
> restait ouvert est repris dans [`ETAT.md`](../../ETAT.md) (mise à jour du 01/01/2027). Le site d'aujourd'hui
> est décrit dans [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md). L'audit de décembre 2026 a corrigé l'Explorer depuis (étiquettes de la
> carte 3D, lien vers la fiche, filtre des cavaliers, adresse `?ref=`) : voir
> [`audit-2026-12.md`](audit-2026-12.md).

# Rapport — chantier X, mode Explorer en 3D (jalon J3)

Branche `claude/j3-explorer`, partie du commit `be420be`. PR en brouillon vers `main`.

## Ce qui est fait

**Pages** (aucun fichier de l'habillage touché) :

- `/explorer/` : choix du profil (quatre tuiles). Ne charge **rien** de 3D.
- `/explorer/<profil>/` pour `msp1`, `n3pp`, `ffp5cs-230v`, `ffp5cs-12v` :
  - la carte en 3D (`<model-viewer>`) : tourner (glisser), zoomer (pincer, molette), trois points de vue
    (dessus, biais, recentrer) ;
  - **toucher une pièce** (sur la carte ou dans la liste) : panneau avec référence, valeur, rôle
    (exactement le texte du mode Souder), étape, sens si polarisée, mention « Touche à l'alimentation »,
    liens vers Souder et vers l'étape du guide ; la pièce passe en cyan et reçoit une étiquette ;
  - **étape choisie** : les pièces de l'étape s'allument en bleu, tout le reste s'estompe (la liste HTML
    se limite aussi à l'étape) ;
  - **pièces polarisées (±) et d'alimentation (⚡)** : deux boutons ; les pièces concernées s'allument
    (orange / rouge) **et** reçoivent une étiquette « ± sens · D5 » ou « ⚡ alim · J2 » sur la carte,
    avec la même mention en toutes lettres dans la liste et le panneau. La couleur n'est jamais seule ;
  - le modèle se charge **à l'ouverture de la page seulement**, avec un indicateur (barre + pourcentage) ;
  - **repli sans WebGL** (ou si le modèle ne se charge pas) : message lisible, liens vers Souder et vers
    le guide, et la liste des pièces, le panneau et les filtres continuent de marcher ;
  - la liste de **toutes les pièces existe en HTML** (par étape, avec rôle), lisible sans JavaScript ;
  - cibles de toucher ≥ 44 px (testé), `alt` du modèle, noms accessibles des boutons,
    `prefers-reduced-motion` respecté (pas de rotation automatique ; la caméra saute au lieu de glisser) ;
  - rappel visible : Explorer ne remplace pas le guide ; les avertissements de sécurité (dont « Le 230 V »
    sur ffp5cs 230 V) et les contrôles avant mise sous tension y restent, avec un lien.

**Données et import** (`scripts/importer-n3u.mjs`, `lib/explorer.mjs`, `source/n3u/`) :

- Même commit source que J1 : **`cd64d8a`** (les `etapes.json` et les PNG sont donc restés identiques :
  vérifié, aucun fichier existant de `source/n3u/` n'a changé).
- Les GLB d'origine sont compressés **meshopt, sans simplification, sans fusion de nœuds**
  (glTF Transform 4.5.1, niveau « medium »). Seul le **GLB compressé** est versionné (3,1 à 3,4 Mo
  chacun, soit environ 13 Mo pour les quatre) ; les empreintes du GLB d'origine et du GLB compressé
  sont dans `PROVENANCE.json` (`modele_3d` et `fichiers`). L'import est déterministe (relancé : mêmes
  empreintes).
- **Garde-fou demandé** : avant un réimport complet, le script compare les `etapes.json` à ceux déjà
  importés ; s'ils changent, il n'importe que les GLB (option `--glb-seulement` pour le forcer). Essayé.
- Nouveau fichier dérivé par profil, `n3u-<profil>.boites.json` : centre et taille de chaque pièce
  nommée, mesurés sur le GLB d'origine (voir « Décisions »).

**Mesures** `[mesuré]` (GLB compressé, taille du fichier / transféré si le serveur compresse en gzip) :

| Profil | GLB d'origine | GLB compressé | gzip -9 |
|---|---|---|---|
| msp1 | 7,28 Mio | 3,08 Mio | 0,46 Mio |
| n3pp | 7,33 Mio | 3,11 Mio | 0,47 Mio |
| ffp5cs 230 V | 7,50 Mio | 3,28 Mio | 0,48 Mio |
| ffp5cs 12 V | 7,58 Mio | 3,34 Mio | 0,48 Mio |

La cible « environ 0,5 Mo transférés par profil » est tenue **à condition que le serveur compresse**
(voir « Hors périmètre »). Sans compression, le téléchargement est de 3,1 à 3,4 Mo.

**Contrôles CI** (`scripts/controles/explorer.mjs`, bloquants) :

- le GLB compressé de chaque profil existe, figure dans `PROVENANCE.json`, son empreinte et sa taille
  correspondent ; il est bien en meshopt (pas en Draco) ;
- **chaque référence posée (hors `H*` et `TP*`) est un nœud nommé du GLB** (76, 68, 86 et 104 références
  vérifiées) et a sa boîte englobante ;
- plafonds : **4 Mio** par GLB et **0,7 Mio** en gzip (`lib/explorer.mjs`, mesuré : 3,1 à 3,4 Mio et
  0,46 à 0,48 Mio) ;
- le site construit contient model-viewer, le décodeur, les quatre GLB et les pages ; `explorer.js`
  n'appelle aucune adresse externe et règle le décodeur meshopt local.

**Tests navigateur** (`tests/explorer.test.mjs`, 12 tests, sous la **CSP réelle** lue dans
`deploy/.htaccess` et injectée par l'en-tête ; chaque test échoue sur la moindre erreur console, erreur
JavaScript, requête échouée ou réponse HTTP ≥ 400) : les quatre profils se chargent ; Souder, Imprimer,
l'accueil et `/explorer/` ne téléchargent jamais la 3D ; choix d'une étape puis d'une pièce (panneau,
liens, surbrillance vérifiée dans la scène 3D) ; filtres ± et ⚡ avec le mot ; toucher une pièce sur la
carte la choisit et un glisser ne choisit rien ; repli sans WebGL ; cibles ≥ 44 px ; mouvement réduit.

## Ce qui n'est pas fait

- Pas de rotation automatique ni d'animation (voulu). Pas de réalité augmentée (inutile ici).
- `H1`–`H7` et `TP1`–`TP4` ne sont pas dessinés dans le modèle (décision de J0) : ils figurent dans la
  liste avec la mention « Pas dans le modèle 3D », sans surbrillance.
- Pas de capture d'écran ajoutée au dépôt (aucune image nouvelle).
- Les liens « fiche de la pièce » (J2) ne sont pas branchés : `d.pieces[ref].f` n'existe pas encore dans
  le modèle ; à ajouter dans le panneau quand F aura fusionné.

## Décisions prises

1. **Même commit source (`cd64d8a`)**, pas de réimport au commit courant : aucun intérêt, et cela
   garde les guides cohérents avec les `etapes.json` relus.
2. **Boîtes englobantes (`*.boites.json`) plutôt que la position du nœud.** L'origine d'un nœud est le
   repère du boîtier (broche 1 pour une diode, etc.), pas son centre : la visée de la caméra et les
   étiquettes tombaient à côté. Les boîtes sont calculées à l'import sur le GLB **d'origine** (flottants),
   car seul le GLB compressé est versionné ; elles sont versionnées et couvertes par `PROVENANCE.json`.
3. **Surbrillance via la scène three.js interne de model-viewer** (propriété `scene`, version **4.4.0
   épinglée**) : model-viewer n'expose pas les nœuds nommés. Une variante de matériau par
   (matériau d'origine × aspect) est partagée entre les pièces, jamais une copie par pièce. Si une mise
   à jour de model-viewer retire cet accès, la page **reste utilisable** (3D, étiquettes, liste) et
   seule la surbrillance disparaît ; un test (« surbrillance vérifiée dans la scène 3D ») le fera savoir.
4. **Pas de CDN, y compris pour le décodeur** : par défaut model-viewer irait chercher le décodeur
   meshopt sur un CDN. `explorer.js` règle `meshoptDecoderLocation` sur `/js/meshopt_decoder.js` (le
   `meshopt_decoder.cjs` du paquet, passthrough Eleventy) **avant** de donner son `src` au modèle ; un
   contrôle de la CI le vérifie. Le bundle de model-viewer contient aussi des adresses Draco/KTX2
   (`gstatic`) : jamais utilisées pour nos GLB (meshopt), et la CSP les bloquerait.
5. **`explorer.js` en JavaScript simple, sans Alpine** : la liste et le panneau marchent même si la 3D
   échoue ; moins de dépendances.
6. **`base.njk` (habillage) non touché** : les pages Explorer chargent leur propre feuille de style et
   leur script dans le contenu. Elles posent `mode: explorer`, utilisable par le menu.
7. Plafonds de taille : 4 Mio (fichier) et 0,7 Mio (gzip), soit environ 25 % de marge sur les mesures.
8. Dépendances épinglées en version exacte, en `devDependencies` : `@google/model-viewer` 4.4.0,
   `@gltf-transform/core|extensions|functions` 4.5.1, `meshoptimizer` 1.3.0. Les trois bibliothèques de
   compression ne servent qu'à l'import et aux contrôles (chargées à la demande) ; le site n'en reçoit
   que `model-viewer.min.js` et le décodeur.
9. J1 et J2 : le panneau rappelle que leur statut « alimentation » dépend de l'entrée 5 V choisie dans
   Souder (décision d'Oliv du 08/12/2026), au lieu de l'affirmer.

## Points pour Oliv

- **À tester sur un téléphone** : ouvrir `/explorer/msp1/`, tourner la carte avec un doigt (le défilement
  vertical de la page reste libre : pour pencher la carte, utiliser « Vue de dessus » / « Vue en biais »),
  pincer pour zoomer, toucher une pièce, puis allumer une étape. Dire si le rythme et le poids
  (quelques Mo au premier chargement) conviennent à l'établi, avec le wifi du lycée.
- Les pièces « d'alimentation » et « polarisées » viennent telles quelles des données de `n3_firmwires`
  (`touche_alimentation`, `polarise`) : msp1 compte 21 pièces d'alimentation et 12 polarisées. Leur
  liste est exacte au sens des données, pas relue pièce par pièce [à vérifier] côté matériel.
- Aucune décision laissée ouverte qui bloque la fusion.

## Fichiers hors périmètre à faire changer par l'orchestrateur

- **`deploy/.htaccess`** : ajouter la compression et un cache pour les GLB, sinon le téléchargement est de
  3,1 à 3,4 Mo au lieu de ≈ 0,5 Mo `[mesuré]` (le gzip de ces fichiers est de 0,46 à 0,48 Mio) :
  ```
  <IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE model/gltf-binary
  </IfModule>
  ```
  et, dans le bloc `mod_headers`, `<FilesMatch "\.glb$"> Header set Cache-Control "public, max-age=86400" </FilesMatch>`.
  Non vérifiable ici (pas de serveur Apache) : à contrôler après la première publication
  (`curl -sI -H 'Accept-Encoding: gzip' https://buildiot.olution.info/modeles/n3u-msp1.glb`).
- **`src/_includes/base.njk` / menu (chantier H)** : activer « Explorer » dès que `/explorer/` existe ;
  les pages posent `mode: explorer` pour l'état « page courante ».
- **`README.md` et `ETAT.md`** : Explorer est en ligne (`/explorer/`) ; le tableau « D'où viennent les
  données » doit mentionner les GLB compressés et les `*.boites.json` ; la commande de réimport devient
  `node scripts/importer-n3u.mjs ../n3_firmwires [--glb-seulement]`. Le dépôt grossit d'environ 13 Mo.
- **`tests/souder.test.mjs`** : rien à faire. Le test était fragile (déjà rouge sur `be420be` dans mon bac
  à sable : la boucle de pose s'arrêtait avant qu'Alpine ait dessiné le premier bouton) ; le correctif
  `d1b1b0d` de la branche socle l'a réglé. Je l'ai **fusionné dans ma branche** (fusion sans conflit, aucun
  fichier de l'orchestrateur modifié par moi) pour que ma CI soit verte.
