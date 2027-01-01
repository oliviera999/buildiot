---
profil: ffp5cs-230v
titre: "Guide de soudure ffp5cs 230 V — aquaponie, bloc 5 V externe"
source:
  doc: https://claude.ai/artifact/TiivSp6N6VJptGbzdFiD3V
  revision: 11
  lu_le: 2026-12-08
---

## Ouverture : ce que tu poses sur ffp5cs 230 V

ffp5cs est la carte de l'aquaponie. Elle reçoit du 5 V d'un bloc externe, lit des sondes (niveaux d'eau, température, lumière) et commande jusqu'à six modules relais. Ce guide renvoie au Guide commun pour les gestes de soudure, les pièces qui ont un sens et les contrôles. Lis le Guide commun d'abord.

:::olu point
L'aquaponie ne s'arrête jamais : pompes, lumière, chauffage. Sa carte porte 96 repères à poser.
:::

### Le 230 V : ce que tu fais, ce que tu ne fais pas

**Il n'y a aucun 230 V sur la carte.** Le 230 V ne passe que par les contacts des modules relais, qui sont hors de la carte, dans un coffret isolant fermé.

- ☐ **Tu ne câbles jamais de 230 V.** Ni toi, ni un autre élève. C'est un adulte compétent qui le fait, une fois ta carte terminée et contrôlée.
- ☐ Toi, tu soudes la carte. Tu visses seulement des fils de commande en 0 / 3,3 V et 5 V sur les borniers des canaux.
- ☐ Le 230 V est protégé en amont (fusible ou disjoncteur, différentiel 30 mA). La carte ne protège aucune charge. [RELIRE OLIV]

:::olu grave
Consigne : la carte reste hors tension tant que tu n'as pas fini les contrôles. Le 230 V n'est jamais près de ton fer à souder.
:::

### Ce qui est posé, ce qui reste vide

| Zone | Posé sur ffp5cs 230 V | Laissé vide |
|---|---|---|
| Entrée 5 V | J2 (jack), J1 (bornier), Q12, R57, D12, C1 | rien |
| Vers le DevKit | D5, C14, embase JP22 | rien |
| Rail capteurs et servos (permanent) | Q7, Q8, R34, R35, R48, U1, C11, C12, embase JP1 | rien |
| Servos | J15, J16, R20, R21, C2 (470 µF) | rien |
| Six canaux de relais | J39 à J44, JP5 à JP10, R1 à R4, R28, R31, R5 à R8, R29, R32 | rien |
| Sondes HC-SR04 | J7, J8, J9, R14 à R19, JP13 à JP15 | rien |
| Autres capteurs | J10, J11, J12, J13, J14, R23, R24, R25, R26, R27, R54, C3, C4, C10 | J21, J22, J25, J28 à J34, R38, R39, R43 à R47, R49 à R53, R58, C13, C6 à C9, D11, JP12 |
| Rail et service | J17, J18, J19, J20, TP1 à TP4, LED5, R13 | rien |
| Bus 12 V | rien | J26, J36, J37, Q11, D8, D9, R40, C5 |

Les six canaux de commande sont posés, même si tu n'as que quatre modules au départ : K5 et K6 attendent leurs modules en option. [RELIRE OLIV]

### Les cavaliers de ffp5cs 230 V

Les embases de JP1, JP5 à JP10 et JP13 à JP22 se soudent toutes. Les capuchons se posent selon ce tableau, à la dernière étape.

| Cavalier | Position | Pourquoi |
|---|---|---|
| JP1 | fermé (1-2) | le rail capteurs et servos reste alimenté en permanence |
| JP13, JP14, JP15 | fermés (1-2) | les ponts d'écho des trois sondes HC-SR04 sont en circuit |
| JP20 | fermé (1-2) | le bas de pont de la cellule de lumière sur J12 est en circuit |
| JP5 à JP10 | sans cavalier | AUTO : le firmware commande les relais. Un cavalier force un relais, sans le firmware. |
| JP16 à JP19, JP21 | sans cavalier | sans objet sur ffp5cs |
| JP22 | **à décider après une mesure du bloc** | voir ci-dessous |

JP7 (chauffage) et JP10 (AUX2) n'ont jamais de cavalier en position 1-2 : la broche 1 n'est pas câblée et on ne force pas un chauffage. Une barrette sans capuchon est une position valide, pas un oubli.

### La source et JP22

La source est un bloc 5 V, 2 A au moins (3 A de préférence), branché sur le jack J2 **ou** sur le bornier J1 : jamais les deux. D5 coûte 0,3 à 0,45 V [simulé] ; JP22 la contourne.

| Tension du bloc sous charge, mesurée | JP22 | USB du DevKit en même temps |
|---|---|---|
| 5,2 V | ôté | permis [simulé] |
| 5,0 V ou moins | posé | **jamais** |
| entre les deux | [à vérifier] demande à Oliv | — |

La tension du bloc n'est pas encore mesurée. Tant que cette mesure manque, JP22 reste sans cavalier et l'USB ne se branche jamais avec le bloc. [RELIRE OLIV] [à vérifier : mesure du bloc par Oliv]

**Pourquoi cette hausse de 0,2 V compte.** Avec un bloc à 5,2 V, la marge du régulateur du DevKit reste de +0,02 à +0,17 V [simulé]. Avec 5,0 V et six modules, elle passe à −0,21 V dans le pire cas. [RELIRE OLIV]

### Sécurité

- ☐ Le jack J2 reçoit du **5 V** seulement. Un bloc 12 V a la même fiche : lis l'étiquette avant de brancher.
- ☐ Le bloc ne se branche qu'après les contrôles du Guide commun : C1 à C7 d'abord, carte débranchée ; puis le bloc est branché pour C8 et C9, sous la surveillance d'un adulte. [RELIRE POLARITÉ — OPUS]
- ☐ Jamais deux sources 5 V en même temps (J1 et J2 ensemble, ou bloc et USB sans JP22 ôté).

![Ouverture : carte ffp5cs 230 V, pièces posées en couleur, pièces vides en gris](etape-0-ouverture.png)

## Étape 1 : résistances et diodes

Ce sont les pièces les plus basses. On les soude en premier, la carte à plat sur la table. Les résistances n'ont pas de sens. Les deux diodes en ont un : lis la section 5.1 du Guide commun avant de les poser.

:::olu travail
31 résistances, deux diodes. Une valeur à la fois, et la carte se remplit toute seule.
:::

### Les 31 résistances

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
| 100 kΩ (tolérant : 47–220 kΩ [estimé]) | R35 | 1 | Tire la grille de Q7 vers +5V (avec JP1 fermé, le rail reste alimenté) | ☐ | ☐ |
| 100 kΩ (tolérant : 47–470 kΩ [estimé]) | R57 | 1 | Tient la grille de Q12 (protection contre l'inversion) à la masse | ☐ | ☐ |

Total : 2 + 6 + 1 + 1 + 3 + 1 + 3 + 1 + 2 + 6 + 1 + 1 + 1 + 1 + 1 = 31 résistances. [RELIRE OLIV : pour les rôles]

**Pourquoi ces valeurs ?** La 470 Ω en série de chaque relais compte : avec 470 Ω, le transistor du module relais est saturé au pire cas ; avec 1 kΩ, il ne l'est plus [simulé]. Un module dont l'entrée a 2,2 kΩ ne collerait pas au pire cas : l'essai sur table du module le contrôle. Les 2 kΩ des ponts d'écho ramènent le 5 V de la sonde vers un niveau que le GPIO accepte. [RELIRE OLIV]

**Précises ou tolérantes ?** Sur ffp5cs 230 V, les résistances précises sont R14 à R16 (rapport R17-19 / R14-16 entre 1,2 et 2,0 [calculé]), R17 à R19 (2 kΩ, pas 2,2 kΩ [calculé]) et R27 (10 kΩ, 5 % suffit [à vérifier]) : pour celles-là, on respecte la valeur (ou le rapport) indiquée, sans valeur voisine. Les 24 autres résistances sont tolérantes : la plage acceptée est écrite entre parenthèses derrière la valeur dans le tableau, et la fiche de chaque pièce explique pourquoi.

![Étape 1 : résistances et diodes](etape-1-resistances-diodes.png)

### Les deux diodes

[RELIRE POLARITÉ — OPUS] Avant chaque diode, fais les trois gestes de la section 5 du Guide commun : repérer la marque K de la carte, repérer la bague de la pièce, enfiler pour que les deux soient du même côté.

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

D11 n'est pas posée sur ffp5cs 230 V : son emplacement reste vide.

## Étape 2 : condensateurs céramiques 100 nF

Trois petits disques, tous identiques, sans sens. Ils sont un peu plus hauts que les résistances. [à vérifier sur les pièces réelles]

:::olu loupe
Trois disques identiques. Si tu en as moins de trois, coche « pas encore reçu » pour les derniers.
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

Total : 3 condensateurs. [RELIRE OLIV : pour les rôles] C6 à C9 et C13 ne sont pas posés sur ffp5cs 230 V.

**Pourquoi 100 nF ?** C'est la valeur habituelle d'un découplage ou d'un filtre sur une entrée analogique. Aucun calcul spécifique n'est noté dans le dépôt. [RELIRE OLIV]

![Étape 2 : condensateurs céramiques 100 nF](etape-2-condensateurs-ceramiques.png)

## Étape 3 : barrettes, embases de cavaliers et supports femelles

Ces pièces viennent de longues barrettes de 40 broches que tu coupes à la longueur voulue. On soude une broche d'abord, pour contrôler que la pièce est droite (section 6 du Guide commun).

:::olu travail
Une barrette droite, c'est une barrette qui a eu droit à une seule soudure d'essai avant les autres.
:::

Couper une barrette : compte les broches dont tu as besoin, plie la barrette à l'endroit voulu ou coupe avec la pince, et lime si besoin. Une barrette femelle perd une broche à chaque coupe. [RELIRE OLIV]

### Embases pour cavaliers (17)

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
| JP13, JP14, JP15 | 2 chacune | Ponts d'écho des trois sondes HC-SR04 (fermés sur ffp5cs) | ☐ | ☐ |
| JP16, JP17, JP18, JP19 | 2 chacune | Bas de pont des LDR du tracker (sans objet sur ffp5cs, sans cavalier) | ☐ | ☐ |
| JP20 | 2 | Bas de pont de la cellule de lumière sur J12 (fermé) | ☐ | ☐ |
| JP21 | 2 | Rappel du DHT extérieur (sans objet sur ffp5cs, sans cavalier) | ☐ | ☐ |
| JP22 | 2 | Court-circuite la diode D5 (position selon la mesure du bloc). Touche à l'alimentation. | ☐ | ☐ |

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
| J14 | 4 | Extension I2C, par exemple pour une horloge DS3231 : masse, 3,3 V, SCL, SDA | ☐ | ☐ |

[À VÉRIFIER avec tes modules réels] L'ordre des broches des modules OLED et DS3231 varie d'un fournisseur à l'autre. Compare l'ordre sur ton module à l'ordre ci-dessus avant de le brancher.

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

## Étape 5 : borniers à vis et jack

Quinze borniers à vis (pas de 5,08 mm) : quatre à 2 plots, huit à 3 plots et trois à 4 plots, plus le jack J2. C'est là que se vissent les fils des sondes, des modules relais et de l'alimentation. Un bornier n'a pas de polarité, mais il a un sens de pose : le trou où entre le fil doit regarder le bord de la carte. Les fils se branchent après les contrôles : ne visse aucun fil maintenant.

:::olu travail
Quinze borniers, trois gestes : bon côté, bien plaqué, deux extrémités d'abord.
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
| J1 | 2 | +5V, GND | le bloc 5 V, s'il n'est pas sur le jack. Touche à l'alimentation. | ☐ | ☐ |
| J7 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 AQUA | ☐ | ☐ |
| J8 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 TANK | ☐ | ☐ |
| J9 | 4 | 5V, TRIG, ECHO, GND | la sonde HC-SR04 POTA | ☐ | ☐ |
| J10 | 3 | 3,3 V, DATA, GND | le DHT11 ou DHT22 | ☐ | ☐ |
| J11 | 3 | 3,3 V, DATA, GND | la sonde de température DS18B20 [à vérifier avec la sonde réelle] | ☐ | ☐ |
| J12 | 2 | 3,3 V, ADC | la cellule de lumière (LDR) déportée | ☐ | ☐ |
| J18 | 2 | +5V, GND | distribution du 5 V | ☐ | ☐ |
| J19 | 2 | +3V3_SW, GND | distribution du 3,3 V | ☐ | ☐ |
| J39 | 3 | GND, +5V, S | module relais K1 : pompe de l'aquarium | ☐ | ☐ |
| J40 | 3 | GND, +5V, S | module relais K2 : pompe du réservoir | ☐ | ☐ |
| J41 | 3 | GND, +5V, S | module relais K3 : chauffage | ☐ | ☐ |
| J42 | 3 | GND, +5V, S | module relais K4 : lumière | ☐ | ☐ |
| J43 | 3 | GND, +5V, S | module relais K5 : AUX1 (option) | ☐ | ☐ |
| J44 | 3 | GND, +5V, S | module relais K6 : AUX2 (option) | ☐ | ☐ |

Total : 1 + 3 + 2 + 3 + 6 = 15 borniers. Sur la carte, les trois bornes des canaux sont sérigraphiées S / +5V / GND vu du bord haut (bornes 3, 2, 1). [RELIRE OLIV : pour les rôles] J1 est le seul bornier qui touche à l'alimentation.

**Les modules relais.** La carte ne pilote que des modules **actifs à l'état haut** (type KY-019). Un module actif à l'état bas colle quand il devrait être au repos. Avant de brancher un module, fais l'essai sur table de la fiche MODULES_RELAIS §8. [à vérifier : essai sur table pas encore fait]

### Le jack J2

J2 est la prise du bloc (5,5 × 2,1 mm). C'est la pièce la plus massive de la carte. Elle a un sens : son ouverture regarde le bord gauche de la carte. Le centre est le +. [RELIRE POLARITÉ — OPUS] [à vérifier sur la pièce réelle]

- ☐ J'ai tourné l'ouverture du jack vers le bord gauche de la carte.
- ☐ Je l'ai enfiché à fond, ses trois pattes dans leurs trous.
- ☐ J'ai soudé une patte, vérifié qu'il est plaqué, puis soudé les deux autres (les pattes sont larges : chauffe un peu plus longtemps).
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçu, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO J2 sur la carte et son ouverture — à prendre par Oliv]

![Étape 5 : borniers et jack J2](etape-5-borniers.png)

## Étape 6 : Q7, Q12 et U1 (boîtiers TO-220)

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.3 du Guide commun.

Trois pièces de même forme (un petit bloc noir avec une languette métallique) : deux MOSFET IRF4905 (Q7 et Q12) et un régulateur LD1117V33 (U1). Elles se ressemblent. Lis le texte imprimé sur chaque pièce avant de la poser.

:::olu vigilant
Consigne : lis le texte sur chaque pièce, compare avec Q7, Q12 ou U1 écrit sur la carte. Une étape à faire sans te presser.
:::

Pour chaque pièce :

- ☐ J'ai lu le texte imprimé sur la pièce.
- ☐ J'ai comparé avec la référence de la carte (Q7, Q12 ou U1).
- ☐ J'ai reposé la languette comme le dessin de la carte. [à vérifier sur la carte réelle]
- ☐ J'ai enfilé les trois pattes, sans les plier.
- ☐ J'ai soudé les trois pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures (pas de pont d'étain).
- ☐ Pas encore reçue, je reviens plus tard. Ces trois pièces touchent à l'alimentation.

| Réf. | Pièce à lire sur le boîtier | Ordre des pattes sur la carte (1, 2, 3) | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| Q7 | IRF4905 | G, D, S | Interrupteur du rail capteurs et servos. Avec JP1 fermé sur ffp5cs, il est contourné : le rail reste alimenté en permanence. | ☐ | ☐ |
| Q12 | IRF4905 | G, D, S | Protège l'entrée 5 V : si la source est branchée à l'envers, rien ne passe [simulé] | ☐ | ☐ |
| U1 | LD1117V33 | GND, OUT, IN (ce n'est pas un 78xx) | Régulateur 3,3 V du rail capteurs | ☐ | ☐ |

Q7 et Q12 portent le même texte, mais ils ne se posent pas au même endroit. Regarde la référence blanche à côté de chaque emplacement. Q11 n'est pas posé sur ffp5cs 230 V.

[PHOTO Q7, Q12 et U1 sur la carte — à prendre par Oliv] [PHOTO un IRF4905 et un LD1117V33 côte à côte, texte lisible — à prendre par Oliv]

**Pourquoi Q12 ?** Avec Q12, si la source est branchée à l'envers, le courant inverse mesure moins de 10 nA et la carte reprend normalement quand on la rebranche correctement [simulé]. [RELIRE OLIV]

![Étape 6 : Q7, Q12, U1 (TO-220)](etape-6-to220.png)

## Étape 7 : condensateurs électrolytiques

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.2 du Guide commun.

Cinq petits cylindres. Ce sont les pièces les plus hautes de la carte, d'où leur place ici. Un électrolytique a un + et un −.

:::olu vigilant
Consigne : la bande − est du côté opposé à la pastille carrée de la carte. Vérifie avant de souder.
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

[ATTENTION à vérifier avec tes pièces réelles] L'écart entre les trous de C2 et de C14 est de 3,5 mm sur la carte (empreinte pour un cylindre de 8 mm de diamètre). Un cylindre plus petit a parfois des pattes plus proches. S'il ne rentre pas, écarte doucement les pattes avec la pince plate, sans forcer. Si c'est impossible, ne force pas : note-le et dis-le. [à vérifier]

| Réf. | Valeur et tension | Rôle en une phrase | Posé | Pas encore reçu |
|---|---|---|---|---|
| C11 | 10 µF / 25 V (tolérant : 10–100 µF [estimé]) | Entrée du régulateur 3,3 V U1 | ☐ | ☐ |
| C12 | 100 µF / 16 V (tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]) | Sortie du régulateur U1 : un LD1117 exige au moins 10 µF en électrolytique pour rester stable | ☐ | ☐ |
| C2 | 470 µF / 16 V (tolérant : 220–680 µF [estimé]) | Réservoir des servos (appels de courant des SG90) | ☐ | ☐ |
| C14 | 220 µF / 16 V (tolérant : 100–470 µF [estimé]) | Tient le DevKit pendant les creux du rail 5 V [simulé sur msp1] | ☐ | ☐ |
| C1 | 1000 µF / 16 V (tolérant : 470–1000 µF [estimé]) | Réservoir du rail 5 V (le plus haut) : alimente aussi les modules relais, les servos et les sondes | ☐ | ☐ |

**Pourquoi C2 vaut 470 µF ici.** Sur ffp5cs, JP1 est fermé : le rail reste alimenté, et Q7 ne se ferme pas à chaque réveil sur un C2 vide. Le creux du 3,3 V vu sur msp1 avec 470 µF n'a donc pas lieu ici. C'est une conséquence du montage, pas une mesure sur ffp5cs. [RELIRE OLIV] [à vérifier]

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
| JP13 | fermé (1-2) | ☐ | ☐ |
| JP14 | fermé (1-2) | ☐ | ☐ |
| JP15 | fermé (1-2) | ☐ | ☐ |
| JP20 | fermé (1-2) | ☐ | ☐ |
| JP5 à JP10, JP16 à JP19, JP21 | aucun cavalier | ☐ j'ai vérifié | — |
| JP22 | **dépend de la mesure du bloc** : sans cavalier tant que Oliv n'a pas mesuré | ☐ j'ai vérifié | — |

Cinq capuchons au départ. Gardes-en deux de rechange. [RELIRE POLARITÉ — OPUS : pour JP1 et JP22]

- ☐ J'ai vérifié chaque cavalier avec le contrôle C5 du Guide commun et le tableau de l'ouverture.
- ☐ JP22 reste sans cavalier tant que la tension du bloc n'est pas mesurée.
- ☐ JP5 à JP10 restent sans cavalier : un cavalier ici force un relais, donc une pompe, une lumière ou un chauffage.

### Les entretoises

Six trous M3 aux coins et sur les bords. Chaque trou reçoit une vis M3 et une entretoise (H1, H2, H3, H4, H6, H7). Elles tiennent la carte dans le boîtier.

- ☐ J'ai mis une vis M3 et une entretoise dans chacun des six trous.
- ☐ Pas encore reçues, je reviens plus tard.

![Étape 8 : supports du DevKit, cavaliers, entretoises](etape-8-devkit-cavaliers-entretoises.png)

## Contrôles avant mise sous tension, version ffp5cs 230 V

Les contrôles C1 à C9 sont décrits dans la section 7 du Guide commun. Fais-les dans l'ordre. Voici ce qui change pour ffp5cs 230 V. [RELIRE POLARITÉ — OPUS : pour C2, C3, C4, C5 et C7]

:::olu grave
Consigne : la carte reste débranchée tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Aucun module relais n'est branché pendant les contrôles. Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte.
:::

| Contrôle | Ce qui est propre à ffp5cs 230 V |
|---|---|
| C2. Sens des diodes | D5, D12 (deux diodes). D11, D8 et D9 ne sont pas posées. |
| C3. Sens des électrolytiques | C1, C2, C11, C12, C14 (cinq condensateurs). C5 n'est pas posé. |
| C4. Pièces à trois pattes | Q7 et Q12 portent « IRF4905 » ; U1 porte « LD1117 » ; Q8 porte « BC337 ». Q11 n'est pas posé. |
| C5. Cavaliers | JP1, JP13, JP14, JP15, JP20 fermés ; JP5 à JP10, JP16 à JP19, JP21 sans cavalier ; JP22 selon la mesure du bloc. |
| C7. Polarité et tension | Le bloc donne 5 V sur sa fiche, mesuré au multimètre, hors de la carte, avant d'être branché sur J2 ou J1. Lis l'étiquette : un bloc 12 V a la même fiche. Une seule source. [RELIRE OLIV] [à vérifier avec ton bloc réel] |
| C8. Sans DevKit | TP2 (+5V) est légèrement en dessous de la tension du bloc. JP1 étant fermé, TP3 (+3V3_SW) est alimenté par U1 : il doit lire environ 3,3 V. [à vérifier : non simulé pour ffp5cs] |
| C9. Avec le DevKit | Avec une source à 5,2 V et JP22 sans cavalier : TP2 ≈ 5,1 V et TP4 ≈ 3,30 V [simulé]. USB branché en même temps : permis seulement si JP22 est sans cavalier. |

**Mesure de la tension du bloc sous charge.** C'est la mesure qui décide de JP22. Branche le bloc sur la carte avec le DevKit et quatre modules relais collés (une charge proche de la réelle), puis lis la tension sur TP2. [à vérifier : procédure à valider par Oliv avant usage] Note le résultat : 5,2 V ou plus, JP22 ôté ; 5,0 V ou moins, JP22 posé, sans jamais d'USB. [RELIRE OLIV]

**Au premier essai d'un module relais.** Fais l'essai sur table de la fiche MODULES_RELAIS §8 avant de brancher un module sur J39 à J44. Le module colle-t-il à l'état haut ? Reste-t-il au repos à l'état bas ? [à vérifier : essai pas encore fait]

- ☐ C1 à C9 sont cochés dans le Guide commun.
- ☐ Les points du tableau ci-dessus, propres à ffp5cs 230 V, sont faits.
- ☐ La page « À reprendre » ne contient aucune pièce qui touche à l'alimentation.
- ☐ Aucun fil 230 V n'est relié à la carte ni aux modules par un élève.

![Contrôles avant mise sous tension : points de test et JP22](controles.png)

## À reprendre

Pour chaque pièce « pas encore reçue », coche la case en face de sa ligne. Quand elle arrive, retourne à la page de son étape, pose-la, puis coche « posée ».

**Règle.** Si une ligne marquée oui (elle touche à l'alimentation) est cochée « à reprendre » et n'est pas encore posée, la mise sous tension est interdite : ni bloc, ni DevKit, ni USB.

:::olu content
Tout ce qui reste est sur cette page. Une ligne à la fois : quand elle est posée, tu coches, et la liste raccourcit.
:::

| Pièce(s) | Étape | Touche à l'alimentation | À reprendre | Reçue et posée |
|---|---|---|---|---|
| R20, R21 (220 Ω) | 1 | non | ☐ | ☐ |
| R1, R2, R3, R4, R28, R31 (470 Ω) | 1 | non | ☐ | ☐ |
| R34 (1 kΩ) | 1 | oui | ☐ | ☐ |
| R13, R14, R15, R16, R54 (1 kΩ) | 1 | non | ☐ | ☐ |
| R17, R18, R19 (2 kΩ) | 1 | non | ☐ | ☐ |
| R24, R25, R26 (4,7 kΩ) | 1 | non | ☐ | ☐ |
| R5, R6, R7, R8, R23, R27, R29, R32 (10 kΩ) | 1 | non | ☐ | ☐ |
| R48 (10 kΩ) | 1 | oui | ☐ | ☐ |
| R35, R57 (100 kΩ) | 1 | oui | ☐ | ☐ |
| D5 | 1 | oui | ☐ | ☐ |
| D12 | 1 | oui | ☐ | ☐ |
| C3, C4, C10 (100 nF) | 2 | non | ☐ | ☐ |
| JP1 (embase) | 3 | oui | ☐ | ☐ |
| JP22 (embase) | 3 | oui | ☐ | ☐ |
| JP5 à JP10, JP13 à JP21 (embases) | 3 | non | ☐ | ☐ |
| J15, J16, J17, J20 (barrettes) | 3 | non | ☐ | ☐ |
| J13, J14 (supports femelles) | 3 | non | ☐ | ☐ |
| Q8 | 4 | oui | ☐ | ☐ |
| LED5 | 4 | non | ☐ | ☐ |
| TP1, TP2, TP3, TP4 | 4 | oui | ☐ | ☐ |
| J1 (bornier) | 5 | oui | ☐ | ☐ |
| J2 (jack) | 5 | oui | ☐ | ☐ |
| J7 à J12, J18, J19, J39 à J44 (borniers) | 5 | non | ☐ | ☐ |
| Q7, Q12, U1 | 6 | oui | ☐ | ☐ |
| C1, C11, C12, C14 | 7 | oui | ☐ | ☐ |
| C2 | 7 | non | ☐ | ☐ |
| Supports du DevKit (2 × 19 broches) | 8 | non | ☐ | ☐ |
| Cavaliers (capuchons) | 8 | JP1 : oui | ☐ | ☐ |
| Vis et entretoises M3 (H1 à H4, H6, H7) | 8 | non | ☐ | ☐ |

La liste des pièces qui touchent à l'alimentation est celle du Guide commun, section 8, validée par Oliv le 07/12/2026. J2 s'y ajoute : c'est la prise du bloc.

- ☐ Une ligne **oui** reste non posée : je ne branche pas.
- ☐ Toutes les lignes **oui** sont posées : je passe aux contrôles C1 à C9.

![À reprendre : emplacements restés vides, repérés en pointillé](etape-1-a-reprendre.png)
