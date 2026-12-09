# Rapport du chantier F — fiches pièces à deux niveaux (jalon J2)

_09/12/2026 · branche `claude/j2-fiches` · PR n° 5 (brouillon vers `main`)._

## Fait

- **374 fiches**, une par pièce posée, **par référence et par profil** : msp1 86, n3pp 78,
  ffp5cs 230 V 96, ffp5cs 12 V 114. Chaque fiche a deux niveaux :
  - un texte **générique** court, pour un élève de lycée ;
  - **« Pour aller plus loin »** : à quoi la pièce est reliée, comment elle agit, ce qui
    arriverait sans elle, pourquoi cette valeur.
- **Schéma** `data/fiches/<famille>.yml`, documenté dans [`data/fiches/LISEZMOI.md`](../../data/fiches/LISEZMOI.md) :
  - une référence porte une liste de **variantes**, et chaque variante dit pour quels profils
    elle vaut ;
  - le texte est partagé quand le rôle est le même sur plusieurs profils ; dès que le rôle change
    (cavalier posé ou non, capteur différent sur le même bornier, pièce posée mais inactive), on
    écrit une variante de plus. Résultat : 231 textes pour 374 fiches ;
  - rien n'est recopié des données : la valeur, l'empreinte, le brochage, le sens et l'étape sont
    lus dans `source/n3u/`.
- **Pages** (`src/piece/`) :
  - `/piece/<profil>/<ref>/` contient :
    - l'en-tête : référence, valeur, étape (avec un lien vers l'étape du guide), étiquettes
      « polarisée », « alimentation » ou « sans sens », et le sens de montage tiré des données ;
    - le texte générique ;
    - pour une pièce d'alimentation, **l'avertissement du guide, mot pour mot** : la règle du
      guide commun (section 8) et les encadrés de sécurité de l'ouverture du guide du profil
      (« Sécurité », « Le 230 V… », « Le 12 V… »), lus dans `data/guides/` et non recopiés, avec
      des liens vers les deux guides ;
    - « Pour aller plus loin » dans un `<details>`, avec le brochage (pastille → signal) lu dans
      les données ;
    - les renvois « Voir aussi », la pastille de l'image d'étape (lien vers l'étape du guide) et
      le retour vers le mode Souder ;
  - `/piece/<profil>/` : un index par étape, avec la liste des pièces **non posées sur ce
    profil** (elles n'ont pas de fiche) ;
  - `/piece/` : un index des quatre profils ;
  - `/css/piece.css`, produit par `src/piece/piece-css.njk` pour rester dans le périmètre du
    chantier : il ne s'appuie que sur les variables de la charte (`--guide`, `--guide-pale`…).
- **Accroche Souder** (`src/_data/modele.js`) : `p.souder.pieces[ref].f = '/piece/<profil>/<ref>/'`
  pour chaque pièce qui a une fiche (toutes). Le rôle affiché par Souder reste la phrase du guide.
  À défaut (A1, H1 à H7, J2), c'est désormais la **première phrase de la fiche**, et non plus le
  rôle technique des données.
- **Contrôle bloquant** `scripts/controles/fiches.mjs`. Il vérifie :
  - que chaque pièce posée a ses deux niveaux non vides ;
  - qu'il n'y a ni fiche orpheline (référence inexistante ou non posée sur le profil), ni doublon,
    ni renvoi vers une pièce absente ;
  - qu'aucun chiffre électrique n'apparaît sans étiquette (règle ci-dessous) ;
  - qu'il n'y a aucune marque `[RELIRE` dans les fiches ni dans les pages ;
  - que la page de chaque pièce d'alimentation contient la règle du guide commun, mot pour mot,
    et le lien vers elle ;
  - que chaque page de fiche existe, et qu'aucune page ne correspond à une pièce non posée ;
  - que `f` est présent dans les données du mode Souder.
- **Tests** :
  - `tests/fiches.test.mjs` (navigateur) : une fiche s'affiche, son « Pour aller plus loin » est
    replié puis se déplie, l'avertissement est présent, les liens internes des index et d'une
    fiche par profil sont valides, `f` est présent dans les données de Souder ;
  - `tests/fiches-regles.test.mjs` : la règle des chiffres, la lecture des variantes, les familles.
- Les **PDF sont inchangés** (commun 12 pages, msp1 et n3pp 23, ffp5cs 24 chacun) : les fiches
  restent hors PDF.

### Règle « aucun chiffre sans étiquette »

Un nombre suivi d'une unité électrique (V, mV, A, mA, µA, Ω, kΩ, k, MΩ, F, µF, nF, pF, W, Hz)
passe seulement dans l'un de ces cas :

1. une étiquette (`[mesuré]`, `[simulé]`, `[estimé]`, `[calculé]`, `[à vérifier…]`) est dans
   la même phrase ;
2. c'est la valeur nominale de la pièce (champ `valeur` des données, ou champ `nominal` de la
   fiche pour une valeur de fiche technique : tension d'une zener, courant d'une diode…) ;
3. c'est la valeur nominale d'une autre pièce, citée par sa référence dans la même phrase ;
4. c'est une tension nommée de la carte : 3,3 V, 5 V, 12 V, 230 V (noms des rails et des
   sources), ou 5,2 V (consigne de réglage écrite dans les guides).

### Comment c'est fait

1. J'ai écrit le schéma, les gabarits, le contrôle et trois fiches modèles : R57 (résistance),
   D5 (diode, trois variantes selon JP22) et Q8 (transistor, deux variantes selon JP1).
2. La rédaction s'est faite en **neuf lots par famille**, par des sous-agents (rédaction en
   effort moyen) : résistances en deux lots, condensateurs, diodes et LED, transistors et
   régulateur, connecteurs, borniers, cavaliers, divers. Chaque lot avait le brief complet (sources,
   règles, fiches modèles) et un dossier par pièce : données des quatre profils et extraits du
   guide qui la citent. Chaque lot a été validé par le même contrôle avant d'être fusionné.
3. Une **relecture indépendante** a été faite par un agent qui n'a rien écrit (effort élevé),
   en lecture seule : exactitude électronique, étiquettes, rien d'inventé, niveau de langue,
   avertissements intacts. J'ai appliqué ses corrections (voir plus bas).

## Pas fait

- **Les avertissements « rôle repris des données » de `verifier`** (A1, H1 à H7, J2) restent
  affichés : ils viennent de `scripts/verifier.mjs`, qui n'est pas dans mon périmètre. Le correctif
  pour l'orchestrateur est plus bas. Côté site, ces pièces ont maintenant une fiche, et leur rôle
  affiché dans Souder vient de la fiche.
- Le **lien « Fiche » dans le mode Souder** est l'affaire du chantier H (accroche `f` fournie).
- La pastille montre l'image de l'étape entière : les données ne donnent pas la position de chaque
  pièce sur l'image, donc pas de repère de la pièce elle-même.

## Décisions prises

- Fiches **par variante partagée** plutôt que 374 blocs recopiés : moins de texte à relire et à
  maintenir, sans perdre la fiche par profil, puisque le contrôle exige qu'une variante, et une
  seule, couvre chaque couple (profil, référence).
- Pour une pièce d'alimentation, l'avertissement n'est **pas réécrit** dans la fiche : la page le
  lit dans le guide. Il ne peut donc pas diverger, et le contrôle le retrouve mot pour mot. Une
  phrase hors citation précise que « la liste dont parle la règle est dans le guide commun ».
- Sont comptées comme pièces d'alimentation les pièces fixes (`alimFixe`), plus les entrées
  J1 et J2 dès qu'un choix d'entrée peut les rendre telles : c'est la règle la plus prudente.
- Quand les sources se contredisent, les fiches suivent le **guide du profil** et marquent le
  point `[à vérifier]`, sauf erreur manifeste du guide relevée ci-dessous.
- Les tests Souder du socle échouaient par intermittence sur une machine chargée ; j'ai fusionné
  la correction de l'orchestrateur (`d1b1b0d`) : tout est vert.

## Points pour Oliv

Contradictions entre sources relevées pendant la rédaction (les fiches suivent le guide ou
marquent `[à vérifier]`) :

1. **A1, rangée de droite** : les guides de profil disent « 25,4 mm [mesuré par Oliv,
   07/12/2026] », le guide commun (section 6) dit « À CONFIRMER par Oliv avec le DevKit réel ». La
   fiche garde `[à vérifier]`. **Le guide commun est à mettre à jour** si la mesure vaut.
2. **R58 sur ffp5cs 12 V** : le guide 12 V la range dans le diviseur de la sonde du bus 12 V,
   alors qu'avec JP12 en 1-2 c'est R39 (18 kΩ) qui forme le bas du pont et R58 est hors circuit
   (`generate.py`). La fiche suit la conception, avec `[à vérifier]`.
3. **Sortie du buck en ffp5cs 12 V** : `ALIMENTATION.md` la met sur J1, alors que le guide et les
   données la mettent sur J37. Les fiches suivent le guide.
4. **JP22 sur ffp5cs 230 V** : le guide attend la mesure du bloc, alors que `generate.py` dit
   « ôté en service ». Les fiches suivent le guide (`[à vérifier : mesure du bloc par Oliv]`).
5. **Guide n3pp, ouverture** : « Le jack J1 reste en secours », alors que J1 est un bornier et que
   le jack est J2. Coquille à corriger dans le guide (chantier P).
6. **TP3 sur ffp5cs** : le guide commun (C8) dit « 3,30 V si JP1 est fermé (ffp5cs) [simulé] »,
   alors que les guides ffp5cs disent « non simulé pour ffp5cs ». Les fiches suivent les guides
   de profil.
7. **J12 sur msp1** : les données disent « LDR déportée », alors que le guide et `generate.py`
   disent « module d'humidité du sol ». Les fiches suivent le guide.
8. **J41 sur ffp5cs 12 V** (chauffage) : il est dans les canaux K1 à K6 du guide, mais
   `MODULES_RELAIS.md` le donne en option et le README le déconseille sur batterie.
9. **C2 sur msp1** : la sérigraphie dit « 470u », alors qu'on pose 100 µF (décision du 07/12). Pas
   une erreur, mais la carte sera mal étiquetée sur ce profil.
10. **JP21** : le README dit l'inverse du guide et de `generate.py` (fermé = rappel du DHT en
    circuit). Les fiches suivent le guide.
11. **Champ `poser_avant` des données** : pour les canaux de relais, il cite parfois un autre
    cavalier que celui du canal (R2 → JP5 au lieu de JP6, R31 → JP9 au lieu de JP10). Les fiches
    suivent `generate.py`. À signaler à `n3_firmwires`.
12. Beaucoup de « pourquoi cette valeur » ne sont écrits dans aucune source (220 Ω des servos,
    4,7 kΩ des rappels, 1000 µF de C1…) : les fiches donnent l'usage courant, sans chiffre
    inventé, et marquent `[à vérifier]` ce qui touche à la carte.

## Fichiers hors périmètre à changer par l'orchestrateur

- **`scripts/verifier.mjs`**, section 2 : ne plus avertir pour une pièce qui a une fiche. Par
  exemple :

  ```js
  import { lireFiches, indexer } from '../lib/fiches.mjs';
  const fiches = indexer(lireFiches().variantes);
  // …
  else if (!piece.role && !fiches.has(`${p.id}/${piece.ref}`)) sansRoleGuide.push(piece.ref);
  ```

- **`ETAT.md`** : J2 fait, « Reporté à J2 » soldé (fiches, contrôle des chiffres dans `data/fiches/`).
- **`data/guides/*.md`** (chantier P) : les points 1, 5 et 6 ci-dessus.
