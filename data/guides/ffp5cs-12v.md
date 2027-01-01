---
profil: ffp5cs-12v
titre: "Guide de soudure ffp5cs 12 V — aquaponie, batterie AGM et PWM solaire"
source:
  doc: https://claude.ai/artifact/85FWXiCboFRYy6LYMqXYCJ
  revision: 13
  lu_le: 2026-12-08
---

## Ouverture : ce que tu poses sur ffp5cs 12 V

Cette version de ffp5cs vit sur une batterie AGM de 12 V, rechargée par un régulateur solaire PWM. Un module « buck », placé hors de la carte, abaisse le 12 V en 5,2 V pour la carte. La carte lit des sondes (niveaux d'eau, température, lumière) et commande des modules relais. Ce guide renvoie au Guide commun pour les gestes de soudure, les pièces qui ont un sens et les contrôles. Lis le Guide commun d'abord.

:::olu point
Ici, il y a un 12 V sur la carte. Une batterie AGM peut donner un courant très fort : une erreur de fil fait chauffer, pas seulement planter. Sa carte porte 114 repères à poser.
:::

### Le 12 V : ce que tu fais, ce que tu ne fais pas

- ☐ **Le fusible lame de 7,5 à 10 A se pose en dehors de la carte, au plus près de la batterie.** Il est en place avant que tu visses un fil 12 V sur J26. [RELIRE OLIV]
- ☐ **Le 12 V entre par J26 seulement.** Jamais sur J1, jamais sur J37, jamais sur le jack (il n'est pas posé sur cette version).
- ☐ **Tu ne branches jamais la batterie toi-même.** Un adulte le fait, une fois la carte contrôlée.
- ☐ Aucun 230 V sur la carte. Si un chargeur secteur existe quelque part, il ne touche pas à ce travail.

:::olu grave
Consigne : fils 12 V courts, polarité contrôlée deux fois, fusible en place. Ensuite seulement, on branche.
:::

### Ce qui est posé, ce qui reste vide

| Zone | Posé sur ffp5cs 12 V | Laissé vide |
|---|---|---|
| Bus 12 V | J26, Q11, D8, D9, R40, C5, J36, J37 | rien |
| Entrée 5 V | J1 (essais sur table seulement), Q12, R57, D12, C1 | J2 (jack) |
| Vers le DevKit | D5, C14, embase JP22 | rien |
| Rail capteurs et servos (permanent) | Q7, Q8, R34, R35, R48, U1, C11, C12, embase JP1 | rien |
| Servos | J15, J16, R20, R21, C2 (470 µF) | rien |
| Six canaux de relais | J39 à J44, JP5 à JP10, R1 à R4, R28, R31, R5 à R8, R29, R32 | rien |
| Sondes HC-SR04 | J7, J8, J9, R14 à R19, JP13 à JP15 | rien |
| Sonde du bus 12 V (facultative) | J25, R38, R58, R39, R49, C13, D11, JP12 | rien |
| Autres capteurs | J10, J11, J12, J13, J14, J21, J22, J28, R23, R24, R25, R26, R27, R54, C3, C4, C10 | J29 à J34, R43 à R47, R50 à R53, C6 à C9 |
| Rail et service | J17, J18, J19, J20, TP1 à TP4, LED5, R13 | rien |

Les six canaux de commande sont posés, même si tu n'as que trois modules au départ (K1, K2, K4). [RELIRE OLIV]

### Les cavaliers de ffp5cs 12 V

Les embases de JP1, JP5 à JP10 et JP12 à JP22 se soudent toutes. Les capuchons se posent selon ce tableau, à la dernière étape.

| Cavalier | Position | Pourquoi |
|---|---|---|
| JP1 | fermé (1-2) | le rail capteurs et servos reste alimenté en permanence |
| JP12 | 1-2 (18 k) | la sonde du bus 12 V utilise le rapport 118 / 18 |
| JP13, JP14, JP15 | fermés (1-2) | les ponts d'écho des trois sondes HC-SR04 sont en circuit |
| JP20 | fermé (1-2) | le bas de pont de la cellule de lumière sur J12 est en circuit |
| JP5 à JP10 | sans cavalier | AUTO : le firmware commande les relais |
| JP16 à JP19, JP21 | sans cavalier | sans objet sur ffp5cs |
| JP22 | sans cavalier | le buck est réglé à 5,2 V ; l'USB du DevKit est permis en même temps [simulé] |

JP7 (chauffage) et JP10 (AUX2) n'ont jamais de cavalier en position 1-2. Une barrette sans capuchon est une position valide, pas un oubli.

### La source

Tout ce qui alimente la carte est hors carte : batterie AGM, régulateur solaire PWM, fusible, buck. Le buck se règle à 5,2 V au multimètre, **avant** d'être relié à J37. Le 12 V entre par J26, traverse Q11 et ressort par J36 vers l'entrée du buck ; la sortie du buck revient sur J37 [à vérifier sur le schéma]. [RELIRE OLIV]

**Pourquoi 5,2 V.** D5 coûte 0,3 à 0,45 V [simulé]. Avec un buck réglé à 5,1 V, la marge du régulateur du DevKit vaut −0,04 V dans le pire cas et +0,12 V dans le cas typique [simulé]. [RELIRE OLIV]

### Sécurité

- ☐ Q11 protège la carte si la batterie est branchée à l'envers. Elle ne remplace pas ton contrôle de polarité. [RELIRE POLARITÉ — OPUS]
- ☐ Le fusible lame est placé avant J26, jamais après la carte.
- ☐ Le buck n'est relié à J37 qu'après le réglage à 5,2 V et après les contrôles du Guide commun : C1 à C7 d'abord, carte débranchée ; puis le buck est relié pour C8 et C9, sous la surveillance d'un adulte.
- ☐ Chaque pompe 12 V commandée par un relais porte sa diode de roue libre, côté pompe. Cette diode est hors de la carte et ne fait pas partie de ce guide ; un adulte la vérifie. [à vérifier]

![Ouverture : carte ffp5cs 12 V, pièces posées en couleur, pièces vides en gris](etape-0-ouverture.png)

## Étape 1 : résistances et diodes

Ce sont les pièces les plus basses, avec les petites diodes. On les soude en premier, la carte à plat sur la table. Les résistances n'ont pas de sens. Les cinq diodes en ont un : lis la section 5.1 du Guide commun avant de les poser.

:::olu travail
36 résistances, cinq diodes. Une valeur à la fois, et la carte se remplit toute seule.
:::

### Les 36 résistances

Pour chaque résistance, les gestes sont les mêmes :

- ☐ J'ai lu la valeur (bagues, tableau de la section 4 du Guide commun).
- ☐ J'ai placé la résistance à plat, pattes dans les deux trous.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures à la loupe.

Coche la case de chaque résistance dans les tableaux. Une résistance qui manque se coche « pas encore reçue » : passe à la suivante.

| Valeur | Réf. | Quantité | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| 220 Ω (tolérant : 100–470 Ω [estimé]) | R20, R21 | 2 | Série sur le signal de chaque servo [RELIRE OLIV] | ☐ | ☐ |
| 470 Ω (tolérant : 330–560 Ω, jamais ≥ 1 kΩ [estimé]) | R1, R2, R3, R4, R28, R31 | 6 | Série sur la commande de chaque relais K1 à K6 : protège le GPIO si on force un cavalier à l'envers du firmware | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–4,7 kΩ [estimé]) | R34 | 1 | Limite le courant du GPIO13 vers la base de Q8 | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R49 | 1 | Série sur la mesure de la sonde du bus 12 V (ADC_VBAT) | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R13 | 1 | Limite le courant de la LED de présence 5 V | ☐ | ☐ |
| 1 kΩ (précis : rapport R17-19 / R14-16 entre 1,2 et 2,0 [calculé]) | R14, R15, R16 | 3 | Série sur l'écho de chaque sonde HC-SR04 | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R54 | 1 | Série sur l'entrée analogique E (protection du GPIO, fils longs) | ☐ | ☐ |
| 2 kΩ (précis : 2 kΩ, pas 2,2 kΩ [calculé]) | R17, R18, R19 | 3 | Pont diviseur de l'écho (5 V vers 3,3 V), en circuit si JP13, JP14, JP15 sont fermés | ☐ | ☐ |
| 4,7 kΩ (tolérant : 2,2–4,7 kΩ [estimé]) | R24 | 1 | Rappel du bus 1-Wire de la sonde de température | ☐ | ☐ |
| 4,7 kΩ (tolérant : 2,2–10 kΩ, ne pas descendre sous 2,2 kΩ [estimé]) | R25, R26 | 2 | Rappels du bus I2C (SDA et SCL) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–22 kΩ [estimé]) | R5, R6, R7, R8, R29, R32 | 6 | Rappel à la masse de chaque commande de relais : le relais reste au repos tant que l'ESP32 n'a pas démarré | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–10 kΩ [estimé]) | R23 | 1 | Rappel de la donnée du DHT | ☐ | ☐ |
| 10 kΩ (précis : 10 kΩ, 5 % suffit [à vérifier]) | R27 | 1 | Bas de pont de la cellule de lumière sur J12 (actif avec JP20 fermé) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–47 kΩ [estimé]) | R48 | 1 | Garde Q8 éteint tant que le GPIO13 flotte | ☐ | ☐ |
| 18 kΩ (précis : 18 kΩ ±1 %, jamais plus que 18 kΩ [calculé]) | R39 | 1 | Bas de pont de la sonde du bus 12 V (actif avec JP12 en 1-2) | ☐ | ☐ |
| 100 kΩ (tolérant : 47–220 kΩ [estimé]) | R35 | 1 | Tire la grille de Q7 vers +5V (avec JP1 fermé, le rail reste alimenté) | ☐ | ☐ |
| 100 kΩ (R38 précis : 100 kΩ ±1 % conseillé [calculé] ; R58 tolérant : toute valeur, hors circuit [calculé]) | R38, R58 | 2 | R38 : haut du diviseur de la sonde du bus 12 V. R58 : bas de pont du profil 1S (JP12 en 2-3), posée mais hors circuit ici (JP12 en 1-2, c'est R39 qui travaille) [RELIRE — corrigé par relecture] | ☐ | ☐ |
| 100 kΩ (tolérant : 47–220 kΩ [estimé]) | R40 | 1 | Tient la grille de Q11 vers la masse : limite le courant de D9 | ☐ | ☐ |
| 100 kΩ (tolérant : 47–470 kΩ [estimé]) | R57 | 1 | Tient la grille de Q12 (protection contre l'inversion) à la masse | ☐ | ☐ |

Total : 2 + 6 + 1 + 1 + 1 + 3 + 1 + 3 + 1 + 2 + 6 + 1 + 1 + 1 + 1 + 1 + 2 + 1 + 1 = 36 résistances. [RELIRE OLIV : pour les rôles]

**Pourquoi ces valeurs ?** La sonde du bus 12 V utilise le rapport 118 / 18 : un bus à 14,4 V (charge d'une AGM) donne environ 2,2 V sur l'entrée analogique [calculé]. La sonde est facultative : aucun firmware ne la lit aujourd'hui. [RELIRE OLIV]

**Précises ou tolérantes ?** Sur ffp5cs 12 V, les résistances précises sont R14 à R16 (rapport R17-19 / R14-16 entre 1,2 et 2,0 [calculé]), R17 à R19 (2 kΩ, pas 2,2 kΩ [calculé]), R27 (10 kΩ, 5 % suffit [à vérifier]), R38 (100 kΩ ±1 % conseillé [calculé]) et R39 (18 kΩ ±1 %, jamais plus que 18 kΩ [calculé]) : pour celles-là, on respecte la valeur (ou le rapport) indiquée, sans valeur voisine. Les 27 autres résistances sont tolérantes : la plage acceptée est écrite entre parenthèses derrière la valeur dans le tableau, et la fiche de chaque pièce explique pourquoi.

![Étape 1 : résistances et diodes](etape-1-resistances-diodes.png)

### Les cinq diodes

[RELIRE POLARITÉ — OPUS] Avant chaque diode, fais les trois gestes de la section 5 du Guide commun : repérer la marque K de la carte, repérer la bague de la pièce, enfiler pour que les deux soient du même côté. Lis aussi la note sur D9 de la section 5.1. Pour D9, la carte ne porte pas de K : un cercle marque le trou de la cathode et la lettre A celui de l'anode. [RELIRE POLARITÉ — corrigé par relecture, à contrôler sur la carte]

:::olu vigilant
Consigne : une diode se pose dans un seul sens. Vérifie la bague avant de souder.
:::

**D5 — 1N5822** (grosse diode Schottky, entre le rail +5V et la broche 5 V du DevKit)

Rôle : elle empêche l'USB du DevKit de remonter dans la source de la carte. Elle coûte 0,3 à 0,45 V [simulé]. Sa cathode (K, la bague) va côté DevKit (VIN_5V), son anode côté +5V.

- ☐ J'ai repéré la marque K de D5 sur la carte. [à vérifier sur la carte réelle]
- ☐ J'ai repéré la bague de la 1N5822.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes (trou de 1,6 mm, patte plus épaisse : chauffe un peu plus longtemps).
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D5 sur la carte — à prendre par Oliv]

**D12 — TVS 1.5KE6.8A** (grosse diode, sur le rail +5V)

Rôle : elle écrase une surtension brève sur le rail 5 V. Elle ne retient pas un 12 V permanent. Sa cathode (K, la bague) est reliée au rail +5V.

- ☐ J'ai repéré la marque K de D12 sur la carte. [à vérifier]
- ☐ J'ai repéré la bague de la TVS.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D12 sur la carte — à prendre par Oliv]

**D8 — TVS 1.5KE18A** (grosse diode, sur le bus 12 V)

Rôle : elle écrase les surtensions brusques du bus batterie. La carte attend une 1.5KE18A en boîtier DO-201 (une P6KE est trop fine pour l'empreinte). Il n'y a pas de 1.5KE15A locale : elle conduirait à 14,7 V, donc en pleine charge d'une AGM, d'après la note d'achat. Ne la substitue pas. [RELIRE OLIV]

- ☐ J'ai lu « 1.5KE18A » sur la pièce (pas 1.5KE6.8A, qui se ressemble).
- ☐ J'ai repéré la marque K de D8 sur la carte. [à vérifier]
- ☐ J'ai repéré la bague de la TVS.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D8 sur la carte — à prendre par Oliv]

**D9 — 1N4744A** (petite diode en verre [à vérifier sur la pièce reçue], zener de 15 V)

Rôle : elle limite la tension entre la grille et la source de Q11 à 15 V. Sur la carte : la cathode (K, la bague) est côté source de Q11, l'anode côté grille. D9 se pose « debout » sur la carte (anode en haut) : lis la note de la section 5.1 du Guide commun. [RELIRE POLARITÉ — OPUS] [RELIRE POLARITÉ — corrigé par relecture, à contrôler sur la carte] [à vérifier sur la carte réelle]

- ☐ J'ai lu « 1N4744A » sur la pièce.
- ☐ J'ai repéré sur la carte le cercle de D9 (trou de la cathode) et la lettre A (trou de l'anode) : D9 n'a pas de lettre K. [à vérifier]
- ☐ J'ai repéré la bague de la zener.
- ☐ Je l'ai enfilée debout : le corps sur le cercle, bague en bas contre la carte, la patte du haut (anode) dans le trou marqué A.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D9 sur la carte — à prendre par Oliv]

**D11 — BAT85** (petite diode en verre, sur la sonde du bus 12 V)

Rôle : elle limite la tension qui arrive sur l'ADC si une source trop haute est branchée par erreur sur J25. La carte a deux empreintes pour D11 : tu soudes la diode traversante et tu laisses les deux petites pastilles CMS vides. [à vérifier : la variante achetée]

- ☐ J'ai repéré la marque K de D11 sur la carte. [à vérifier]
- ☐ J'ai repéré la bague de la BAT85.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes (verre fragile : plie les pattes loin du corps).
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard.

[PHOTO D11 sur la carte — à prendre par Oliv]

## Étape 2 : condensateurs céramiques 100 nF

Quatre petits disques, tous identiques, sans sens. Ils sont un peu plus hauts que les résistances. [à vérifier sur les pièces réelles]

:::olu loupe
Quatre disques identiques. Si tu en as moins de quatre, coche « pas encore reçu » pour les derniers.
:::

Pour chaque condensateur :

- ☐ J'ai vérifié qu'il est marqué « 104 » ou « 100 nF ».
- ☐ Je l'ai enfilé dans son emplacement (aucun sens).
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.

| Réf. | Valeur | Rôle en une phrase | Posé | Pas encore reçu |
|---|---|---|---|---|
| C3 | 100 nF (tolérant : 47 nF–1 µF [estimé]) | Découplage du 3,3 V des capteurs | ☐ | ☐ |
| C4 | 100 nF (tolérant : 47 nF–1 µF [estimé]) | Découplage du 3,3 V du bus I2C | ☐ | ☐ |
| C10 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre l'entrée analogique E (la cellule de lumière sur J12) | ☐ | ☐ |
| C13 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre la mesure de la sonde du bus 12 V (ADC_VBAT) | ☐ | ☐ |

Total : 4 condensateurs. [RELIRE OLIV : pour les rôles] C6 à C9 ne sont pas posés.

**Pourquoi 100 nF ?** C'est la valeur habituelle d'un découplage ou d'un filtre sur une entrée analogique. Aucun calcul spécifique n'est noté dans le dépôt. [RELIRE OLIV]

![Étape 2 : condensateurs céramiques 100 nF](etape-2-condensateurs-ceramiques.png)

## Étape 3 : barrettes, embases de cavaliers et supports femelles

Ces pièces viennent de longues barrettes de 40 broches que tu coupes à la longueur voulue. On soude une broche d'abord, pour contrôler que la pièce est droite (section 6 du Guide commun).

:::olu travail
Une barrette droite, c'est une barrette qui a eu droit à une seule soudure d'essai avant les autres.
:::

Couper une barrette : compte les broches dont tu as besoin, plie la barrette à l'endroit voulu ou coupe avec la pince, et lime si besoin. Une barrette femelle perd une broche à chaque coupe. [RELIRE OLIV]

### Embases pour cavaliers (18)

Pour chaque embase :

- ☐ J'ai coupé la bonne longueur (2 ou 3 broches).
- ☐ Je l'ai enfichée, la partie longue des broches côté cuivre.
- ☐ J'ai soudé une seule broche.
- ☐ J'ai vérifié qu'elle est droite et plaquée. Sinon, je réchauffe cette broche et je la redresse.
- ☐ J'ai soudé les autres broches.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| JP1 | 3 | Garde le rail capteurs et servos permanent (fermé en 1-2 sur ffp5cs). Touche à l'alimentation. | ☐ | ☐ |
| JP5, JP6, JP7, JP8, JP9, JP10 | 3 chacune | Forcent le relais du canal K1 à K6 (sans cavalier = AUTO). JP7 et JP10 : jamais en 1-2. | ☐ | ☐ |
| JP12 | 3 | Choisit le diviseur de la sonde du bus 12 V (1-2 = 18 k sur ffp5cs 12 V) | ☐ | ☐ |
| JP13, JP14, JP15 | 2 chacune | Ponts d'écho des trois sondes HC-SR04 (fermés) | ☐ | ☐ |
| JP16, JP17, JP18, JP19 | 2 chacune | Bas de pont des LDR du tracker (sans objet, sans cavalier) | ☐ | ☐ |
| JP20 | 2 | Bas de pont de la cellule de lumière sur J12 (fermé) | ☐ | ☐ |
| JP21 | 2 | Rappel du DHT extérieur (sans objet, sans cavalier) | ☐ | ☐ |
| JP22 | 2 | Court-circuite la diode D5 (sans cavalier sur ffp5cs 12 V). Touche à l'alimentation. | ☐ | ☐ |

Les embases JP16 à JP19 et JP21 se soudent même sans cavalier : la carte reste la même pour tous les profils.

### Barrettes mâles

Mêmes gestes. Ces quatre barrettes restent ouvertes : on y branche des fils Dupont ou les servos.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J15 | 3 | Servo « gros » (1 = signal, 2 = 5 V, 3 = masse) | ☐ | ☐ |
| J16 | 3 | Servo « petits » (même ordre) | ☐ | ☐ |
| J17 | 6 | Header de service : 3,3 V, masse, EN, RX0, TX0, 5 V | ☐ | ☐ |
| J20 | 6 | Rail Dupont : 5 V (1-2), masse (3-4), 3,3 V (5-6) | ☐ | ☐ |

### Supports femelles (petites barrettes creuses)

Mêmes gestes, mais ces supports se soudent avec la partie creuse vers le haut.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J13 | 4 | Support de l'écran OLED : masse, 3,3 V, SCL, SDA | ☐ | ☐ |
| J14 | 4 | Extension I2C, par exemple une horloge DS3231 : masse, 3,3 V, SCL, SDA | ☐ | ☐ |
| J21 | 4 | Port I2C libre : même ordre | ☐ | ☐ |
| J22 | 4 | Port I2C libre : même ordre | ☐ | ☐ |
| J28 | 4 | Port I2C libre pour un INA226 : même ordre | ☐ | ☐ |

[À VÉRIFIER avec tes modules réels] L'ordre des broches des modules OLED, DS3231 et INA226 varie d'un fournisseur à l'autre. Compare l'ordre sur ton module à l'ordre ci-dessus avant de le brancher.

![Étape 3 : embases, barrettes et supports](etape-3-barrettes.png)

## Étape 4 : transistor Q8, LED de présence et points de test

:::olu vigilant
Consigne : Q8 a trois pattes différentes, la LED a un sens. Contrôle chaque sens avant de souder.
:::

**Q8 — BC337-40** (petit transistor noir, boîtier TO-92)

[RELIRE POLARITÉ — OPUS]

Rôle : Q8 est le petit transistor qui commande Q7. Sur ffp5cs, JP1 est fermé : le rail capteurs reste alimenté en permanence, mais Q8 se pose quand même, car la carte est la même pour tous les profils. Q8 touche à l'alimentation.

Sur la carte, l'ordre des pattes est sérigraphié : C, B, E (pattes 1, 2, 3). [à vérifier sur la carte réelle]

- ☐ J'ai lu « BC337 » sur la pièce (pas un autre transistor).
- ☐ J'ai repéré sur la carte l'ordre C, B, E et le dessin du boîtier.
- ☐ J'ai repéré la face plate de la pièce et je l'ai orientée comme le dessin de la carte. [à vérifier]
- ☐ J'ai enfilé les trois pattes sans les croiser.
- ☐ J'ai soudé les trois pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures (trois pattes proches : pas de pont d'étain).
- ☐ Pas encore reçu, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO Q8 sur la carte — à prendre par Oliv]

**LED5 — LED verte 5 mm, avec R13 (déjà posée à l'étape 1)**

Rôle : elle s'allume quand le rail 5 V est présent. Lis la section 5.4 du Guide commun : la patte longue est le + (anode), le côté plat du bord est le − (cathode). [à vérifier : quel côté de la carte correspond à la cathode] [RELIRE POLARITÉ — OPUS]

- ☐ J'ai repéré sur la carte le côté de la cathode de LED5. [à vérifier]
- ☐ J'ai repéré sur la LED la patte courte et le côté plat du bord.
- ☐ Je l'ai enfilée, patte courte et côté plat du côté de la cathode.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard.

[PHOTO LED5 sur la carte — à prendre par Oliv]

### Les points de test TP1 à TP4

Ce sont de petits plots où tu poses la pointe du multimètre pendant les contrôles. On y soude une boucle de fil ou un picot. Ils n'ont pas de sens.

| Réf. | Tension mesurée ici | Posé | Pas encore reçu |
|---|---|---|---|
| TP1 | masse (GND) | ☐ | ☐ |
| TP2 | rail +5V | ☐ | ☐ |
| TP3 | rail +3V3_SW (les capteurs) | ☐ | ☐ |
| TP4 | +3V3 du DevKit | ☐ | ☐ |

- ☐ J'ai enfilé la boucle de fil ou le picot.
- ☐ J'ai soudé.
- ☐ J'ai coupé ce qui dépasse.
- ☐ J'ai vérifié la soudure.

Les quatre points de test touchent à l'alimentation : sans eux, tu ne peux pas faire les contrôles du Guide commun.

![Étape 4 : Q8, LED5 et TP1 à TP4](etape-4-q8-points-de-test.png)

## Étape 5 : borniers à vis

Dix-neuf borniers à vis (pas de 5,08 mm) : huit à 2 plots, huit à 3 plots et trois à 4 plots. C'est là que se vissent les fils des sondes, des modules relais et de l'alimentation. Un bornier n'a pas de polarité, mais il a un sens de pose : le trou où entre le fil doit regarder le bord de la carte. Les fils se branchent après les contrôles : ne visse aucun fil maintenant. Le jack J2 n'est pas posé sur cette version.

:::olu travail
Dix-neuf borniers, trois gestes : bon côté, bien plaqué, deux extrémités d'abord.
:::

Pour chaque bornier :

- ☐ J'ai tourné le trou des fils vers le bord de la carte. [à vérifier sur la carte réelle]
- ☐ Je l'ai enfiché à fond.
- ☐ J'ai soudé les deux plots des extrémités.
- ☐ J'ai vérifié qu'il est plaqué à plat. Sinon, je réchauffe un plot et j'appuie.
- ☐ J'ai soudé les plots restants.
- ☐ J'ai vérifié les soudures.

| Réf. | Plots | Ordre des bornes | Sert à brancher | Posé | Pas encore reçu |
|---|---|---|---|---|---|
| J26 | 2 | +12V, GND | l'entrée du bus 12 V, après le fusible lame externe de 7,5 à 10 A. Touche à l'alimentation. | ☐ | ☐ |
| J36 | 2 | +12V, GND | l'entrée du module buck (alimentée par le bus protégé). Touche à l'alimentation. | ☐ | ☐ |
| J37 | 2 | +5V, GND | la sortie 5 V du module buck. Touche à l'alimentation. | ☐ | ☐ |
| J1 | 2 | +5V, GND | essais sur table seulement, buck débranché. Touche à l'alimentation. | ☐ | ☐ |
| J7 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 AQUA | ☐ | ☐ |
| J8 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 TANK | ☐ | ☐ |
| J9 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 POTA | ☐ | ☐ |
| J10 | 3 | 3,3 V, DATA, GND | le DHT11 ou DHT22 | ☐ | ☐ |
| J11 | 3 | 3,3 V, DATA, GND | la sonde de température DS18B20 [à vérifier avec la sonde réelle] | ☐ | ☐ |
| J12 | 2 | 3,3 V, ADC | la cellule de lumière (LDR) déportée | ☐ | ☐ |
| J18 | 2 | +5V, GND | distribution du 5 V | ☐ | ☐ |
| J19 | 2 | +3V3_SW, GND | distribution du 3,3 V | ☐ | ☐ |
| J25 | 2 | VBAT+, GND | la sonde du bus 12 V (facultative) | ☐ | ☐ |
| J39 à J44 | 3 chacun | GND, +5V, S | les modules relais K1 à K6 (K1 pompe aquarium, K2 pompe réservoir, K3 chauffage, K4 lumière, K5 et K6 en option) | ☐ | ☐ |

Total : 8 + 8 + 3 = 19 borniers (8 à 2 plots, 8 à 3 plots, 3 à 4 plots). [RELIRE OLIV : pour les rôles] Sur la carte, les trois bornes des canaux sont sérigraphiées S / +5V / GND vu du bord haut.

**Les modules relais.** La carte ne pilote que des modules **actifs à l'état haut** (type KY-019). La charge d'une pompe 12 V se branche entre COM et NO. Chaque pompe a sa diode de roue libre côté pompe. Fais l'essai sur table de la fiche MODULES_RELAIS §8 avant de brancher un module. [à vérifier : essai pas encore fait]

![Étape 5 : borniers à vis](etape-5-borniers.png)

## Étape 6 : Q7, Q11, Q12 et U1 (boîtiers TO-220)

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.3 du Guide commun.

Quatre pièces de même forme (un petit bloc noir avec une languette métallique) : trois MOSFET IRF4905 (Q7, Q11 et Q12) et un régulateur LD1117V33 (U1). Elles se ressemblent. Lis le texte imprimé sur chaque pièce avant de la poser.

:::olu vigilant
Consigne : lis le texte sur chaque pièce, compare avec Q7, Q11, Q12 ou U1 écrit sur la carte. Une étape à faire sans te presser.
:::

Pour chaque pièce :

- ☐ J'ai lu le texte imprimé sur la pièce.
- ☐ J'ai comparé avec la référence de la carte (Q7, Q11, Q12 ou U1).
- ☐ J'ai reposé la languette comme le dessin de la carte. [à vérifier sur la carte réelle]
- ☐ J'ai enfilé les trois pattes, sans les plier.
- ☐ J'ai soudé les trois pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures (pas de pont d'étain).
- ☐ Pas encore reçue, je reviens plus tard. Ces quatre pièces touchent à l'alimentation.

| Réf. | Pièce à lire sur le boîtier | Ordre des pattes sur la carte (1, 2, 3) | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| Q7 | IRF4905 | G, D, S | Interrupteur du rail capteurs et servos. Avec JP1 fermé, il est contourné : le rail reste alimenté en permanence. | ☐ | ☐ |
| Q11 | IRF4905 | G, D (entrée), S (sortie) | Protège le bus 12 V : si la batterie est branchée à l'envers, rien ne passe [simulé] | ☐ | ☐ |
| Q12 | IRF4905 | G, D, S | Protège l'entrée 5 V : si la source est branchée à l'envers, rien ne passe [simulé] | ☐ | ☐ |
| U1 | LD1117V33 | GND, OUT, IN (ce n'est pas un 78xx) | Régulateur 3,3 V du rail capteurs | ☐ | ☐ |

Q7, Q11 et Q12 portent le même texte, mais ils ne se posent pas au même endroit. Regarde la référence blanche à côté de chaque emplacement.

[PHOTO Q7, Q11, Q12 et U1 sur la carte — à prendre par Oliv] [PHOTO un IRF4905 et un LD1117V33 côte à côte, texte lisible — à prendre par Oliv]

**Pourquoi Q12 ?** Avec Q12, si la source est branchée à l'envers, le courant inverse mesure moins de 10 nA et la carte reprend normalement quand on la rebranche correctement [simulé]. [RELIRE OLIV] Q11 joue le même rôle sur le bus 12 V : batterie branchée à l'envers (−12,8 V), le courant inverse reste sous 1 µA [simulé, rev 0.2]. [RELIRE — corrigé par relecture]

![Étape 6 : Q7, Q11, Q12, U1 (TO-220)](etape-6-to220.png)

## Étape 7 : condensateurs électrolytiques

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.2 du Guide commun.

Six cylindres. Ce sont les pièces les plus hautes de la carte, d'où leur place ici. Un électrolytique a un + et un −.

:::olu vigilant
Consigne : la bande − est du côté opposé à la pastille carrée de la carte. Vérifie avant de souder. Lis aussi la tension : C5 est un 25 V, il ne se confond pas avec un 16 V.
:::

Pour chaque condensateur :

- ☐ J'ai lu la valeur et la tension sur le cylindre (par exemple « 100 µF 16 V »).
- ☐ J'ai repéré sur la carte la pastille carrée (le +). [à vérifier sur la carte réelle]
- ☐ J'ai repéré sur la pièce la bande − et la patte la plus longue (le +).
- ☐ Je l'ai enfilé : la bande − du côté opposé à la pastille carrée.
- ☐ J'ai plaqué le cylindre contre la carte.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçu, je reviens plus tard. Ces pièces touchent à l'alimentation, sauf C2.

[ATTENTION à vérifier avec tes pièces réelles] L'écart entre les trous de C2 et de C14 est de 3,5 mm sur la carte (empreinte pour un cylindre de 8 mm de diamètre). Les trous de C1 et de C5 sont à 5 mm (cylindre de 10 mm). Un cylindre plus petit a parfois des pattes plus proches. S'il ne rentre pas, écarte doucement les pattes avec la pince plate, sans forcer. Si c'est impossible, ne force pas : note-le et dis-le. [à vérifier]

| Réf. | Valeur et tension | Rôle en une phrase | Posé | Pas encore reçu |
|---|---|---|---|---|
| C11 | 10 µF / 25 V (tolérant : 10–100 µF [estimé]) | Entrée du régulateur 3,3 V U1 | ☐ | ☐ |
| C12 | 100 µF / 16 V (tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]) | Sortie du régulateur U1 : un LD1117 exige au moins 10 µF en électrolytique pour rester stable | ☐ | ☐ |
| C2 | 470 µF / 16 V (tolérant : 220–680 µF [estimé]) | Réservoir des servos (appels de courant des SG90) | ☐ | ☐ |
| C14 | 220 µF / 16 V (tolérant : 100–470 µF [estimé]) | Tient le DevKit pendant les creux du rail 5 V [simulé sur msp1] | ☐ | ☐ |
| C1 | 1000 µF / 16 V (tolérant : 470–1000 µF [estimé]) | Réservoir du rail 5 V : alimente aussi les modules relais, les servos et les sondes | ☐ | ☐ |
| C5 | 470 µF / 25 V (tolérant : 220–1000 µF, ≥ 25 V obligatoire [estimé]) | Réservoir du bus 12 V protégé (le plus haut avec C1) | ☐ | ☐ |

C5 est un 25 V : le bus monte à 14,4 V en charge d'une AGM, et un 16 V n'aurait pas la marge. [RELIRE OLIV]

[PHOTO un électrolytique de chaque valeur avec sa bande − — à prendre par Oliv]

![Étape 7 : condensateurs électrolytiques](etape-7-electrolytiques.png)

## Étape 8 : supports du DevKit, cavaliers, entretoises

C'est la dernière étape de soudure. Les supports du DevKit gênent l'accès aux autres soudures : on les pose en dernier. Tu peux faire cette étape même si d'autres pièces sont « à reprendre », mais pas quand une pièce que tu dois encore souder se trouve sous un support.

:::olu travail
Dernière ligne droite. Les supports d'abord, les cavaliers ensuite, la carte est prête à être contrôlée.
:::

### Les deux supports du DevKit (A1)

Deux barrettes femelles de 19 broches. Le DevKit s'enfiche dedans ; il n'est jamais soudé.

**Choisir la rangée de droite.** La carte a deux positions pour la rangée de droite. Pour le DevKit d'Oliv, l'écart entre les deux rangées est de 25,4 mm (1 pouce) [mesuré par Oliv, 07/12/2026]. Choisis la position à 25,4 mm. Si ton DevKit est d'un autre modèle, mesure d'abord (22,86 mm est l'autre position possible).

- ☐ J'ai vérifié l'écart entre les deux rangées de broches de mon DevKit : 25,4 mm.
- ☐ J'ai choisi la rangée de droite à 25,4 mm sur la carte.
- ☐ J'ai coupé deux barrettes de 19 broches.
- ☐ J'ai placé les supports sur la carte, creux vers le haut.
- ☐ J'ai soudé une broche de chaque support, puis vérifié qu'ils sont droits et plaqués.
- ☐ J'ai soudé les autres broches (38 en tout).
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçus, je reviens plus tard.

Méthode possible pour aligner les deux supports : les enfiler sur les broches du DevKit, poser l'ensemble sur la carte, souder une broche de chaque support, puis retirer le DevKit pour finir. [à vérifier par Oliv] Ne chauffe jamais le DevKit lui-même.

[PHOTO les supports du DevKit posés — à prendre par Oliv]

### Les cavaliers

Les capuchons se posent maintenant, d'après le tableau de l'ouverture.

| Cavalier | Position | Posé | Pas encore reçu |
|---|---|---|---|
| JP1 | fermé (1-2) | ☐ | ☐ |
| JP12 | 1-2 (18 k) | ☐ | ☐ |
| JP13 | fermé (1-2) | ☐ | ☐ |
| JP14 | fermé (1-2) | ☐ | ☐ |
| JP15 | fermé (1-2) | ☐ | ☐ |
| JP20 | fermé (1-2) | ☐ | ☐ |
| JP5 à JP10, JP16 à JP19, JP21, JP22 | aucun cavalier | ☐ j'ai vérifié | — |

Six capuchons. Gardes-en deux de rechange. [RELIRE POLARITÉ — OPUS : pour JP1, JP12 et JP22]

- ☐ J'ai vérifié chaque cavalier avec le contrôle C5 du Guide commun et le tableau de l'ouverture.
- ☐ JP22 reste sans cavalier (le buck est réglé à 5,2 V).
- ☐ JP5 à JP10 restent sans cavalier : un cavalier ici force un relais, donc une pompe, une lumière ou un chauffage.

### Les entretoises

Six trous M3 aux coins et sur les bords. Chaque trou reçoit une vis M3 et une entretoise (H1, H2, H3, H4, H6, H7). Elles tiennent la carte dans le boîtier.

- ☐ J'ai mis une vis M3 et une entretoise dans chacun des six trous.
- ☐ Pas encore reçues, je reviens plus tard.

**Le buck.** Le module buck se fixe sur entretoises, hors de la carte, près de J36 et J37. [à vérifier : emplacement réel]

![Étape 8 : supports du DevKit, cavaliers, entretoises](etape-8-devkit-cavaliers-entretoises.png)

## Contrôles avant mise sous tension, version ffp5cs 12 V

Les contrôles C1 à C9 sont décrits dans la section 7 du Guide commun. Fais-les dans l'ordre. Voici ce qui change pour ffp5cs 12 V. [RELIRE POLARITÉ — OPUS : pour C2, C3, C4, C5 et C7]

:::olu grave
Consigne : la carte reste débranchée de la batterie tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Un adulte branche la batterie. Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée par un adulte, sous sa surveillance.
:::

| Contrôle | Ce qui est propre à ffp5cs 12 V |
|---|---|
| C2. Sens des diodes | D5, D8, D9, D11, D12 (cinq diodes). D9 est « debout » sur la carte. |
| C3. Sens des électrolytiques | C1, C2, C5, C11, C12, C14 (six condensateurs). |
| C4. Pièces à trois pattes | Q7, Q11 et Q12 portent « IRF4905 » ; U1 porte « LD1117 » ; Q8 porte « BC337 ». |
| C5. Cavaliers | JP1, JP13, JP14, JP15, JP20 fermés ; JP12 en 1-2 ; JP5 à JP10, JP16 à JP19, JP21, JP22 sans cavalier. |
| C6. Pas de court-circuit | Mesure aussi entre J26-1 et J26-2 (le bus 12 V), en plus des rails 5 V et 3,3 V. [à vérifier : seuils à relever sur la première carte] |
| C7. Polarité et tension | Batterie : polarité lue au multimètre, fusible lame en place, avant le branchement sur J26. Buck : réglé à 5,2 V au multimètre, sortie débranchée de J37. [RELIRE OLIV] [à vérifier avec ta batterie et ton buck réels] |
| C8. Sans DevKit | TP2 (+5V) est légèrement en dessous de 5,2 V. JP1 étant fermé, TP3 (+3V3_SW) est alimenté par U1 : il doit lire environ 3,3 V. [à vérifier : non simulé pour ffp5cs] |
| C9. Avec le DevKit | TP2 ≈ 5,1 V et TP4 ≈ 3,30 V [simulé, source à 5,2 V, JP22 ôté]. L'USB en même temps est permis (JP22 sans cavalier). |

**Ordre de mise sous tension (proposé, à valider par Oliv).** Un adulte branche d'abord le 12 V sur J26, J37 débranché. Le buck reçoit son 12 V par J36 : règle-le à 5,2 V et mesure sa sortie. Coupe, relie le buck à J37, puis refais C8 et C9. [à vérifier] [RELIRE OLIV]

**Au premier essai d'un module relais.** Fais l'essai sur table de la fiche MODULES_RELAIS §8 avant de brancher un module sur J39 à J44. [à vérifier : essai pas encore fait]

- ☐ C1 à C9 sont cochés dans le Guide commun.
- ☐ Les points du tableau ci-dessus, propres à ffp5cs 12 V, sont faits.
- ☐ La page « À reprendre » ne contient aucune pièce qui touche à l'alimentation.
- ☐ Le fusible lame est en place et la batterie est branchée par un adulte seulement.

![Contrôles avant mise sous tension : points de test, J26, J36, J37](controles.png)

## À reprendre

Pour chaque pièce « pas encore reçue », coche la case en face de sa ligne. Quand elle arrive, retourne à la page de son étape, pose-la, puis coche « posée ».

**Règle.** Si une ligne marquée oui (elle touche à l'alimentation) est cochée « à reprendre » et n'est pas encore posée, la mise sous tension est interdite : ni batterie, ni buck, ni DevKit, ni USB.

:::olu content
Tout ce qui reste est sur cette page. Une ligne à la fois : quand elle est posée, tu coches, et la liste raccourcit.
:::

| Pièce(s) | Étape | Touche à l'alimentation | À reprendre | Reçue et posée |
|---|---|---|---|---|
| R20, R21 (220 Ω) | 1 | non | ☐ | ☐ |
| R1, R2, R3, R4, R28, R31 (470 Ω) | 1 | non | ☐ | ☐ |
| R34 (1 kΩ) | 1 | oui | ☐ | ☐ |
| R13, R14, R15, R16, R49, R54 (1 kΩ) | 1 | non | ☐ | ☐ |
| R17, R18, R19 (2 kΩ) | 1 | non | ☐ | ☐ |
| R24, R25, R26 (4,7 kΩ) | 1 | non | ☐ | ☐ |
| R5, R6, R7, R8, R23, R27, R29, R32 (10 kΩ) | 1 | non | ☐ | ☐ |
| R48 (10 kΩ) | 1 | oui | ☐ | ☐ |
| R39 (18 kΩ) | 1 | non | ☐ | ☐ |
| R35, R40, R57 (100 kΩ) | 1 | oui | ☐ | ☐ |
| R38, R58 (100 kΩ) | 1 | non | ☐ | ☐ |
| D5 | 1 | oui | ☐ | ☐ |
| D12 | 1 | oui | ☐ | ☐ |
| D8, D9 | 1 | oui | ☐ | ☐ |
| D11 | 1 | non | ☐ | ☐ |
| C3, C4, C10, C13 (100 nF) | 2 | non | ☐ | ☐ |
| JP1 (embase) | 3 | oui | ☐ | ☐ |
| JP22 (embase) | 3 | oui | ☐ | ☐ |
| JP5 à JP10, JP12 à JP21 (embases) | 3 | non | ☐ | ☐ |
| J15, J16, J17, J20 (barrettes) | 3 | non | ☐ | ☐ |
| J13, J14, J21, J22, J28 (supports femelles) | 3 | non | ☐ | ☐ |
| Q8 | 4 | oui | ☐ | ☐ |
| LED5 | 4 | non | ☐ | ☐ |
| TP1, TP2, TP3, TP4 | 4 | oui | ☐ | ☐ |
| J1, J26, J36, J37 (borniers) | 5 | oui | ☐ | ☐ |
| J7 à J12, J18, J19, J25, J39 à J44 (borniers) | 5 | non | ☐ | ☐ |
| Q7, Q11, Q12, U1 | 6 | oui | ☐ | ☐ |
| C1, C5, C11, C12, C14 | 7 | oui | ☐ | ☐ |
| C2 | 7 | non | ☐ | ☐ |
| Supports du DevKit (2 × 19 broches) | 8 | non | ☐ | ☐ |
| Cavalier de JP1 (capuchon) | 8 | oui | ☐ | ☐ |
| Cavaliers de JP12, JP13, JP14, JP15, JP20 (capuchons) | 8 | non | ☐ | ☐ |
| Vis et entretoises M3 (H1 à H4, H6, H7) | 8 | non | ☐ | ☐ |

La liste des pièces qui touchent à l'alimentation est celle du Guide commun, section 8, validée par Oliv le 07/12/2026. Pour ffp5cs 12 V s'y ajoutent Q11, D8, D9, R40, C5, J26, J36 et J37 (le bus 12 V), selon la liste du Guide commun.

- ☐ Une ligne **oui** reste non posée : je ne branche pas.
- ☐ Toutes les lignes **oui** sont posées : je passe aux contrôles C1 à C9.

![À reprendre : emplacements restés vides, repérés en pointillé](etape-1-a-reprendre.png)
