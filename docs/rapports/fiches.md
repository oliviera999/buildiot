> **Rapport figé (09/12/2026).** Rapport de fin du chantier des fiches pièces (PR n° 5). Il n'est plus tenu à
> jour : les chiffres (nombre de pages des PDF, de tests), la PR « en brouillon » et les demandes « à
> l'orchestrateur » décrivent l'état de ce jour-là. Ce qui restait ouvert est repris dans
> [`ETAT.md`](../../ETAT.md) (mise à jour du 01/01/2027). Le site d'aujourd'hui est décrit dans
> [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md).

# Rapport du chantier F — fiches pièces à deux niveaux (jalon J2)

_09/12/2026 · branche `claude/j2-fiches` · [PR n° 5](https://github.com/oliviera999/buildiot/pull/5) (brouillon vers `main`)._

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
   avertissements intacts. Elle a rendu **74 corrections** (3 graves, 24 moyennes, 47 mineures),
   toutes appliquées après contrôle. Les trois graves :
   - **fausse citation** dans les fiches J1 et J37 (ffp5cs 12 V) : une phrase attribuée au guide
     sur D12 n'y figurait pas. La fiche cite maintenant la vraie phrase : « Elle ne retient pas un
     12 V permanent. » ;
   - **consigne affaiblie** dans la fiche TP2 (ffp5cs 230 V) : « L'USB en même temps n'est permis
     que si JP22 est sans cavalier » laissait croire que l'USB était permis aujourd'hui. La fiche
     cite maintenant le guide : « Tant que cette mesure manque, JP22 reste sans cavalier et l'USB
     ne se branche jamais avec le bloc. »

   Les corrections moyennes portent sur des raisonnements « sans elle » faux (R38, R49), le
   vocabulaire « ouvert / fermé » d'un MOSFET employé à l'envers (Q7, R35, Q8), des chiffres de
   simulation mal lus (D9, R40, C14), un `[mesuré]` posé sur une généralité (D8) et C14 sur n3pp.
4. Pour que la première faute grave ne revienne pas, le contrôle vérifie désormais que **toute
   citation « … » attribuée au guide** (le mot « guide » juste avant) s'y retrouve mot pour mot.
   J'ai aussi contrôlé une à une les 65 citations des fiches : toutes viennent des guides, ou de
   `n3_firmwires` pour 4 d'entre elles.

## Pas fait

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

Décisions à prendre (relevées par la relecture, un simple remplacement ne suffit pas) :

- **Téléverser sur ffp5cs** : `ALIMENTATION.md` §10.6 demande d'ôter JP1 avant de téléverser par
  l'USB (rappel R24 sur GPIO2), et les guides ffp5cs n'en parlent pas. La fiche R24 le signale
  avec `[à vérifier]`.
- **D8** : la carte attend une 1.5KE18A (`generate.py`, BOM, guide), mais `COMMANDE.md` et les
  fichiers d'achats acceptent la P6KE18A en remplacement, et le README parle encore de P6KE18A.
  Faut-il l'accepter ? Il faudra ensuite aligner les documents de `n3_firmwires`.
- **LED5 sur ffp5cs 12 V** : `ALIMENTATION.md` §9.6 conseille de ne pas la poser sur batterie,
  alors que le guide la pose.
- **Chauffage sur batterie (J41, ffp5cs 12 V)** : le README l'interdit, sauf en surplus solaire ;
  le guide 12 V ne le dit pas.
- **Vocabulaire des MOSFET** : choisir une règle commune à tous les documents (« conduit » et
  « bloqué » plutôt que « ouvert » et « fermé », qui prêtent à confusion).

Contradictions entre sources (les fiches suivent la source la plus sûre, ou marquent
`[à vérifier]`) :

1. **A1, rangée de droite** : les quatre guides de profil disent « 25,4 mm [mesuré par Oliv,
   07/12/2026] », alors que le guide commun (section 6) dit encore « À CONFIRMER par Oliv avec le
   DevKit réel ». La fiche reprend l'étiquette des guides de profil. **Le guide commun est à
   mettre à jour.**
2. **R58 sur ffp5cs 12 V** : le guide 12 V la range dans le diviseur de la sonde du bus 12 V,
   alors qu'avec JP12 en 1-2 c'est R39 (18 kΩ) qui forme le bas du pont, et R58 est hors circuit
   (`generate.py`). La relecture confirme : **le guide 12 V se trompe**. La fiche suit la
   conception. Le même guide dit aussi qu'aucun chiffre simulé n'existe pour Q11, alors que
   `SIMULATION.md` §7 en donne.
3. **Sortie du buck en ffp5cs 12 V** : `ALIMENTATION.md` la met sur J1, alors que le guide et les
   données la mettent sur J37. C'est le même point électrique (`VIN_RAW`). Les fiches suivent le
   guide.
4. **JP22 sur ffp5cs 230 V** : le guide attend la mesure du bloc. `generate.py` décrit seulement
   la livraison sans cavalier ; le README et `ALIMENTATION.md` donnent la même règle que le guide.
   Les fiches suivent le guide (`[à vérifier : mesure du bloc par Oliv]`).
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
10. **Guide msp1, étape 7** : les phrases sur C14 (« 2,16 V pendant 2 ms ») et sur C2 (« 2,97 V
    et 3,10 V ») mélangent des cas de simulation différents (boost 5,1 V limité à 1 A, sans C14).
    Les fiches précisent les conditions ; le guide est à reprendre.
11. **Champ `poser_avant` des données** : pour les canaux de relais, il cite parfois un autre
    cavalier que celui du canal (R2 → JP5 au lieu de JP6, R31 → JP9 au lieu de JP10). Les fiches
    suivent `generate.py`. À signaler à `n3_firmwires`.
12. Beaucoup de « pourquoi cette valeur » ne sont écrits dans aucune source (220 Ω des servos,
    4,7 kΩ des rappels, 1000 µF de C1…) : les fiches donnent l'usage courant, sans chiffre
    inventé, et marquent `[à vérifier]` ce qui touche à la carte.

## Fichiers hors périmètre à changer par l'orchestrateur

- ~~`scripts/verifier.mjs` : ne plus avertir pour une pièce qui a une fiche~~ : fait par
  l'orchestrateur (`2414540`), fusionné ici. `verifier` donne maintenant 0 erreur et
  0 avertissement.

- **`ETAT.md`** : J2 fait, « Reporté à J2 » soldé (fiches, contrôle des chiffres dans `data/fiches/`).
- **`data/guides/*.md`** (chantier P) : les contradictions 1, 2, 5, 6 et 10 ci-dessus.
- **`n3_firmwires`** (lecture seule ici) : le champ `role` de `etapes.json` gagnerait à être propre
  à chaque profil (cas de J12 sur msp1), et le champ `poser_avant` des canaux de relais est à
  corriger (point 11).
