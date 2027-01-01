---
profil: n3pp
titre: "Guide de soudure n3pp — serre, chargeur 5 V"
source:
  doc: https://claude.ai/artifact/ES3McTh8dQgseHt1fLdraA
  revision: 14
  lu_le: 2026-12-08
---

## Ouverture : ce que tu poses sur n3pp

n3pp est la carte de la serre. Elle reçoit du 5 V d'un chargeur branché sur le jack. Elle commande une pompe d'arrosage par un module relais, et elle lit des capteurs. Ce guide renvoie au Guide commun pour les gestes de soudure, les pièces qui ont un sens et les contrôles. Lis le Guide commun d'abord.

:::olu point
Une serre qui a soif et qui le dit. Sa carte porte 78 repères à poser.
:::

### Ce qui est posé, ce qui reste vide

| Zone | Posé sur n3pp | Laissé vide sur n3pp |
|---|---|---|
| Entrée 5 V | J2 (jack), J1 (bornier de secours), Q12, R57, D12, C1 | rien |
| Vers le DevKit | D5, C14, embase JP22 | rien |
| Rail capteurs (3,3 V coupé en sommeil) | Q7, Q8, R34, R35, R48, U1, C11, C12 | rien |
| Mesure de tension | J25, R38, R58, R39, R49, C13, D11, JP12 | rien |
| Capteurs | J10, J12, J31 à J34, J13, J21, R23, R25, R26, R27, R50 à R54, C3, C4, C6 à C10 | R24, R43 à R47, J11, J14, J22, J28, J29, J30 |
| Rail et service | J17, J18, J19, J20, TP1 à TP4 | rien |
| Commande de la pompe (canal K1) | J39, R1, R5, embase JP5 | canaux K2 à K6 : J40 à J44, JP6 à JP10, R2 à R4, R6 à R8, R28, R29, R31, R32 |
| Servos, sondes HC-SR04, 12 V, LED | rien | J15, J16, R20, R21, C2, J7 à J9, R13 à R19, J26, J36, J37, Q11, D8, D9, R40, C5, LED5 |

n3pp commande un seul relais, le canal K1 (pompe d'arrosage). Les cinq autres canaux restent vides. [RELIRE OLIV]

### Les cavaliers de n3pp

Les embases de JP1, JP5, JP12 à JP22 se soudent toutes. Les capuchons se posent selon ce tableau, à la dernière étape.

| Cavalier | Position sur n3pp | Pourquoi |
|---|---|---|
| JP1 | parqué en 2-3 | le rail capteurs est coupé pendant le sommeil |
| JP12 | 2-3 (100 k) | le diviseur de la mesure de tension est celui du profil 1S |
| JP20 | fermé (1-2) | le bas de pont R27 de la cellule de lumière sur J12 est en circuit |
| JP22 | **posé** (1-2) | le chargeur donne 5,0 V : le cavalier contourne la diode D5 [simulé] |
| JP5 | sans cavalier | la commande de la pompe est laissée au firmware (AUTO) |
| JP13, JP14, JP15, JP16 à JP19, JP21 | sans cavalier | sans objet sur n3pp (les JP16 à JP19 ouverts = sondes de sol sur J31 à J34) |

Une barrette sans capuchon est une position valide, pas un oubli.

### La source

Tout ce qui alimente la carte est hors carte : un chargeur 5 V, 2 A, qui se branche sur le jack J2. Le bornier J1 reste en secours. [RELIRE — corrigé par relecture] Une seule source à la fois. [RELIRE OLIV]

**Pourquoi JP22 est posé ici.** D5 coûte 0,3 à 0,45 V [simulé]. Avec un chargeur à 5,0 V, la marge du régulateur du DevKit tombe à −0,15 V dans le pire cas et −0,01 V dans le cas typique. Avec JP22 posé, elle vaut +0,32 V [simulé]. Le prix à payer : l'USB du DevKit ne se branche jamais en même temps que le chargeur. [RELIRE OLIV]

### Sécurité

- ☐ JP22 est posé : **jamais le câble USB du DevKit en même temps que le chargeur.** Les deux sources se retrouveraient reliées à travers la seule diode du DevKit. [RELIRE POLARITÉ — OPUS]
- ☐ Le jack J2 reçoit du **5 V** seulement. Un bloc 12 V a la même fiche : lis l'étiquette du bloc avant de le brancher.
- ☐ Aucun 230 V sur la carte. Si la pompe fonctionne en 230 V, un adulte câble le module relais. Tu ne touches jamais à un fil 230 V.
- ☐ Le chargeur ne se branche qu'après les contrôles du Guide commun : C1 à C7 d'abord, carte débranchée ; puis le chargeur est branché pour C8 et C9, sous la surveillance d'un adulte.

![Ouverture : carte n3pp, pièces posées en couleur, pièces vides en gris](etape-0-ouverture.png)

## Étape 1 : résistances et diodes

Ce sont les pièces les plus basses. On les soude en premier, la carte à plat sur la table. Les résistances n'ont pas de sens. Les trois diodes en ont un : lis la section 5.1 du Guide commun avant de les poser.

:::olu travail
19 résistances, trois diodes. Une valeur à la fois, et la carte se remplit toute seule.
:::

### Les 19 résistances

Pour chaque résistance, les gestes sont les mêmes :

- ☐ J'ai lu la valeur (bagues, tableau de la section 4 du Guide commun).
- ☐ J'ai placé la résistance à plat, pattes dans les deux trous.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures à la loupe.

Coche la case de chaque résistance dans les tableaux. Une résistance qui manque se coche « pas encore reçue » : passe à la suivante.

| Valeur | Réf. | Quantité | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| 470 Ω (tolérant : 330–560 Ω, jamais ≥ 1 kΩ [estimé]) | R1 | 1 | Série sur la commande du relais K1 : protège le GPIO si on force le cavalier JP5 à l'envers du firmware | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–4,7 kΩ [estimé]) | R34 | 1 | Limite le courant du GPIO13 vers la base de Q8 | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R49 | 1 | Série sur la mesure de tension (ADC_VBAT) | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R50, R51, R52, R53 | 4 | Série sur les quatre entrées analogiques A à D (protection du GPIO, fils longs) | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R54 | 1 | Série sur l'entrée analogique E (protection du GPIO, fils longs) | ☐ | ☐ |
| 4,7 kΩ (tolérant : 2,2–10 kΩ, ne pas descendre sous 2,2 kΩ [estimé]) | R25, R26 | 2 | Rappels du bus I2C (SDA et SCL) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–22 kΩ [estimé]) | R5 | 1 | Rappel à la masse de la commande K1 : le relais reste au repos tant que l'ESP32 n'a pas démarré | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–10 kΩ [estimé]) | R23 | 1 | Rappel de la donnée du DHT | ☐ | ☐ |
| 10 kΩ (précis : 10 kΩ, 5 % suffit [à vérifier]) | R27 | 1 | Bas de pont de la cellule de lumière sur J12 (actif avec JP20 fermé) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–47 kΩ [estimé]) | R48 | 1 | Garde Q8 éteint tant que le GPIO13 flotte : le rail capteurs reste coupé | ☐ | ☐ |
| 18 kΩ (tolérant : toute valeur, hors circuit, quand JP12 est en 2-3 [calculé]) | R39 | 1 | Bas de pont du profil 12 V : posée mais inactive sur n3pp, JP12 en 2-3 l'ignore | ☐ | ☐ |
| 100 kΩ (tolérant : 47–220 kΩ [estimé]) | R35 | 1 | Tire la grille de Q7 vers +5V : Q7 est ouvert par défaut, le rail capteurs est coupé | ☐ | ☐ |
| 100 kΩ (précis : 100 kΩ ±1 % conseillé [calculé]) | R38, R58 | 2 | Diviseur 100 k / 100 k de la mesure de tension | ☐ | ☐ |
| 100 kΩ (tolérant : 47–470 kΩ [estimé]) | R57 | 1 | Tient la grille de Q12 (protection contre l'inversion) à la masse | ☐ | ☐ |

Total : 1 + 1 + 1 + 4 + 1 + 2 + 1 + 1 + 1 + 1 + 1 + 1 + 2 + 1 = 19 résistances. [RELIRE OLIV : pour les rôles]

**Pourquoi ces valeurs ?** Les valeurs banales (1 kΩ en série, 4,7 kΩ et 10 kΩ en rappel) sont des usages courants. Le diviseur R38 / R58 compte vraiment : l'entrée analogique de l'ESP32 ne doit pas voir plus de 3,3 V, et il divise la tension par deux. Sur n3pp, J25 reçoit le 5 V par un fil (voir l'étape 5), donc l'entrée lit 2,5 V [calculé]. [RELIRE OLIV]

**Précises ou tolérantes ?** Sur n3pp, les résistances précises sont R27 (10 kΩ, 5 % suffit [à vérifier]) et R38 et R58 (100 kΩ ±1 % conseillé [calculé]) : pour celles-là, on respecte la valeur (ou le rapport) indiquée, sans valeur voisine. Les 16 autres résistances sont tolérantes : la plage acceptée est écrite entre parenthèses derrière la valeur dans le tableau, et la fiche de chaque pièce explique pourquoi.

![Étape 1 : résistances et diodes](etape-1-resistances-diodes.png)

### Les trois diodes

[RELIRE POLARITÉ — OPUS] Avant chaque diode, fais les trois gestes de la section 5 du Guide commun : repérer la marque K de la carte, repérer la bague de la pièce, enfiler pour que les deux soient du même côté.

:::olu vigilant
Consigne : une diode se pose dans un seul sens. Vérifie la bague avant de souder.
:::

**D5 — 1N5822** (grosse diode Schottky, entre le rail +5V et la broche 5 V du DevKit)

Rôle : elle empêche l'USB du DevKit de remonter dans la source de la carte. Elle coûte 0,3 à 0,45 V [simulé]. Sur n3pp, JP22 la contourne. Sa cathode (K, la bague) va côté DevKit (VIN_5V), son anode côté +5V.

- ☐ J'ai repéré la marque K de D5 sur la carte. [à vérifier sur la carte réelle]
- ☐ J'ai repéré la bague de la 1N5822.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes (trou de 1,6 mm, patte plus épaisse : chauffe un peu plus longtemps).
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D5 sur la carte — à prendre par Oliv]

**D12 — TVS 1.5KE6.8A** (grosse diode, sur le rail +5V)

Rôle : elle écrase une surtension brève sur le rail 5 V. Sa cathode (K, la bague) est reliée au rail +5V.

- ☐ J'ai repéré la marque K de D12 sur la carte. [à vérifier]
- ☐ J'ai repéré la bague de la TVS.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO D12 sur la carte — à prendre par Oliv]

**D11 — BAT85** (petite diode en verre, sur la mesure de tension)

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

Huit petits disques, tous identiques, sans sens. Ils sont un peu plus hauts que les résistances. [à vérifier sur les pièces réelles]

:::olu loupe
Huit disques identiques. Compte-les avant de commencer : si tu en as moins de huit, coche « pas encore reçu » pour les derniers.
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
| C6, C7, C8, C9 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtrent chacune l'une des quatre entrées analogiques A à D (les sondes de sol sur J31 à J34) | ☐ | ☐ |
| C10 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre l'entrée analogique E (la cellule de lumière sur J12) | ☐ | ☐ |
| C13 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre la mesure de tension (ADC_VBAT) | ☐ | ☐ |

Total : 1 + 1 + 4 + 1 + 1 = 8 condensateurs. [RELIRE OLIV : pour les rôles]

**Pourquoi 100 nF ?** C'est la valeur habituelle d'un découplage ou d'un filtre sur une entrée analogique. Aucun calcul spécifique n'est noté dans le dépôt. [RELIRE OLIV]

![Étape 2 : condensateurs céramiques 100 nF](etape-2-condensateurs-ceramiques.png)

## Étape 3 : barrettes, embases de cavaliers et supports femelles

Ces pièces viennent de longues barrettes de 40 broches que tu coupes à la longueur voulue. On soude une broche d'abord, pour contrôler que la pièce est droite (section 6 du Guide commun).

:::olu travail
Une barrette droite, c'est une barrette qui a eu droit à une seule soudure d'essai avant les autres.
:::

Couper une barrette : compte les broches dont tu as besoin, plie la barrette à l'endroit voulu ou coupe avec la pince, et lime si besoin. Une barrette femelle perd une broche à chaque coupe. [RELIRE OLIV]

### Embases pour cavaliers (13)

Pour chaque embase :

- ☐ J'ai coupé la bonne longueur (2 ou 3 broches).
- ☐ Je l'ai enfichée, la partie longue des broches côté cuivre.
- ☐ J'ai soudé une seule broche.
- ☐ J'ai vérifié qu'elle est droite et plaquée. Sinon, je réchauffe cette broche et je la redresse.
- ☐ J'ai soudé les autres broches.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| JP1 | 3 | Coupe le rail capteurs pendant le sommeil (parqué en 2-3 sur n3pp). Touche à l'alimentation. | ☐ | ☐ |
| JP5 | 3 | Force le relais K1 : sans cavalier = le firmware décide (AUTO) | ☐ | ☐ |
| JP12 | 3 | Choisit le diviseur de la mesure de tension (2-3 = 100 k sur n3pp) | ☐ | ☐ |
| JP13, JP14, JP15 | 2 chacune | Ponts d'écho des sondes HC-SR04 (sans objet sur n3pp, sans cavalier) | ☐ | ☐ |
| JP16, JP17, JP18, JP19 | 2 chacune | Bas de pont des LDR du tracker (sans cavalier sur n3pp : sondes de sol sur J31 à J34) | ☐ | ☐ |
| JP20 | 2 | Bas de pont de la cellule de lumière sur J12 (fermé sur n3pp) | ☐ | ☐ |
| JP21 | 2 | Rappel du DHT extérieur (sans objet sur n3pp, sans cavalier) | ☐ | ☐ |
| JP22 | 2 | Court-circuite la diode D5 (cavalier posé sur n3pp). Touche à l'alimentation. | ☐ | ☐ |

Les embases JP13 à JP19 et JP21 se soudent même sans cavalier : la carte reste la même pour tous les profils.

### Barrettes mâles

Mêmes gestes. Ces deux barrettes restent ouvertes : on y branche des fils Dupont.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J17 | 6 | Header de service : 3,3 V, masse, EN, RX0, TX0, 5 V | ☐ | ☐ |
| J20 | 6 | Rail Dupont : 5 V (1-2), masse (3-4), 3,3 V commuté (5-6) | ☐ | ☐ |

### Supports femelles (petites barrettes creuses)

Mêmes gestes, mais ces supports se soudent avec la partie creuse vers le haut.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J13 | 4 | Support de l'écran OLED : masse, 3,3 V, SCL, SDA | ☐ | ☐ |
| J21 | 4 | Port I2C libre : même ordre | ☐ | ☐ |

[À VÉRIFIER avec ton écran OLED réel] L'ordre des broches des modules OLED varie d'un fournisseur à l'autre. Compare l'ordre sur ton module à l'ordre ci-dessus avant de le brancher.

![Étape 3 : embases, barrettes et supports](etape-3-barrettes.png)

## Étape 4 : transistor Q8 et points de test

:::olu vigilant
Consigne : Q8 a trois pattes différentes. Contrôle le sens avant de souder.
:::

**Q8 — BC337-40** (petit transistor noir, boîtier TO-92)

[RELIRE POLARITÉ — OPUS]

Rôle : Q8 est le petit transistor qui commande Q7. Le GPIO13 du DevKit lui parle, via R34. Quand le GPIO13 est à l'état haut, Q8 conduit, Q7 conduit, et le rail capteurs est alimenté. Quand le GPIO13 flotte ou dort, R48 garde Q8 éteint : le rail reste coupé. Q8 touche à l'alimentation.

Sur la carte, l'ordre des pattes est sérigraphié : C, B, E (de gauche à droite sur la carte, pattes 1, 2, 3). [à vérifier sur la carte réelle]

- ☐ J'ai lu « BC337 » sur la pièce (pas un autre transistor).
- ☐ J'ai repéré sur la carte l'ordre C, B, E et le dessin du boîtier.
- ☐ J'ai repéré la face plate de la pièce et je l'ai orientée comme le dessin de la carte. [à vérifier]
- ☐ J'ai enfilé les trois pattes sans les croiser.
- ☐ J'ai soudé les trois pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures (trois pattes proches : pas de pont d'étain).
- ☐ Pas encore reçu, je reviens plus tard. Cette pièce touche à l'alimentation.

[PHOTO Q8 sur la carte — à prendre par Oliv]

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

![Étape 4 : Q8 et TP1 à TP4](etape-4-q8-points-de-test.png)

## Étape 5 : borniers à vis et jack

Onze borniers à vis (pas de 5,08 mm) : cinq à 2 plots et six à 3 plots, plus le jack J2. C'est là que se vissent les fils des capteurs, du module relais et de l'alimentation. Un bornier n'a pas de polarité, mais il a un sens de pose : le trou où entre le fil doit regarder le bord de la carte. Les capteurs se branchent après les contrôles : ne visse aucun fil maintenant.

:::olu travail
Onze borniers, trois gestes : bon côté, bien plaqué, deux extrémités d'abord.
:::

Pour chaque bornier :

- ☐ J'ai tourné le trou des fils vers le bord de la carte. [à vérifier sur la carte réelle]
- ☐ Je l'ai enfiché à fond.
- ☐ J'ai soudé les deux plots des extrémités.
- ☐ J'ai vérifié qu'il est plaqué à plat. Sinon, je réchauffe un plot et j'appuie.
- ☐ J'ai soudé les plots restants.
- ☐ J'ai vérifié les soudures.

| Réf. | Plots | Ordre des bornes (1, 2, 3) | Sert à brancher | Posé | Pas encore reçu |
|---|---|---|---|---|---|
| J1 | 2 | +5V, GND | une alimentation 5 V de secours. Touche à l'alimentation. | ☐ | ☐ |
| J10 | 3 | 3,3 V, DATA, GND | le DHT11 ou DHT22 | ☐ | ☐ |
| J12 | 2 | 3,3 V, ADC | la cellule de lumière (LDR) déportée | ☐ | ☐ |
| J18 | 2 | +5V, GND | distribution du 5 V | ☐ | ☐ |
| J19 | 2 | +3V3_SW, GND | distribution du 3,3 V des capteurs | ☐ | ☐ |
| J25 | 2 | VBAT+, GND | la mesure de tension : sur n3pp, un fil l'unit au +5V de J18 (voir ci-dessous) | ☐ | ☐ |
| J31, J32, J33, J34 | 3 chacun | 3V3_SW, SIG, GND | les quatre sondes de sol [à vérifier avec les sondes réelles] | ☐ | ☐ |
| J39 | 3 | 1 = GND, 2 = +5V, 3 = S (sérigraphié S / +5V / GND vu du bord haut) | le module relais K1 (pompe d'arrosage) : actif à l'état haut seulement | ☐ | ☐ |

Total : 1 + 1 + 1 + 1 + 1 + 1 + 4 + 1 = 11 borniers. [RELIRE OLIV : pour les rôles] J1 est le seul bornier qui touche à l'alimentation (avec J2 ci-dessous).

**J25 sur n3pp.** n3pp n'a pas de batterie. Le firmware lit la tension sur J25 et croit sinon que la batterie est vide : il partirait en veille d'urgence. Le dépôt prévoit un fil qui relie J25-1 au +5V de J18-1, ou de désactiver la clé serveur 112. Tu poses le fil après les contrôles, pas avant. [à vérifier au premier allumage]

### Le jack J2

J2 est la prise du chargeur (5,5 × 2,1 mm). C'est la pièce la plus massive de la carte. Elle a un sens : son ouverture regarde le bord gauche de la carte. Le centre est le +. [RELIRE POLARITÉ — OPUS] [à vérifier sur la pièce réelle]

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
| Q7 | IRF4905 | G, D, S | Interrupteur du rail capteurs : il coupe le 5 V des capteurs pendant le sommeil (JP1 en 2-3) | ☐ | ☐ |
| Q12 | IRF4905 | G, D, S | Protège l'entrée 5 V : si la source est branchée à l'envers, rien ne passe [simulé] | ☐ | ☐ |
| U1 | LD1117V33 | GND, OUT, IN (ce n'est pas un 78xx) | Régulateur 3,3 V du rail capteurs | ☐ | ☐ |

Q7 et Q12 portent le même texte, mais ils ne se posent pas au même endroit. Regarde la référence blanche à côté de chaque emplacement. Q11 n'est pas posé sur n3pp : son emplacement reste vide.

[PHOTO Q7, Q12 et U1 sur la carte — à prendre par Oliv] [PHOTO un IRF4905 et un LD1117V33 côte à côte, texte lisible — à prendre par Oliv]

**Pourquoi Q12 ?** Avec Q12, si la source est branchée à l'envers, le courant inverse mesure moins de 10 nA et la carte reprend normalement quand on la rebranche correctement [simulé]. [RELIRE OLIV]

![Étape 6 : Q7, Q12, U1 (TO-220)](etape-6-to220.png)

## Étape 7 : condensateurs électrolytiques

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.2 du Guide commun.

Quatre petits cylindres. Ce sont les pièces les plus hautes de la carte, d'où leur place ici. Un électrolytique a un + et un −.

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
- ☐ Pas encore reçu, je reviens plus tard. Ces pièces touchent à l'alimentation.

[ATTENTION à vérifier avec tes pièces réelles] L'écart entre les trous de C14 est de 3,5 mm sur la carte (empreinte pour un cylindre de 8 mm de diamètre). Un cylindre plus petit a parfois des pattes plus proches. S'il ne rentre pas, écarte doucement les pattes avec la pince plate, sans forcer. Si c'est impossible, ne force pas : note-le et dis-le. [à vérifier]

| Réf. | Valeur et tension | Rôle en une phrase | Posé | Pas encore reçu |
|---|---|---|---|---|
| C11 | 10 µF / 25 V (tolérant : 10–100 µF [estimé]) | Entrée du régulateur 3,3 V U1 | ☐ | ☐ |
| C12 | 100 µF / 16 V (tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]) | Sortie du régulateur U1 : un LD1117 exige au moins 10 µF en électrolytique pour rester stable | ☐ | ☐ |
| C14 | 220 µF / 16 V (tolérant : 100–470 µF [estimé]) | Tient le DevKit pendant les creux du rail 5 V, à la fermeture de Q7 [simulé] | ☐ | ☐ |
| C1 | 1000 µF / 16 V (tolérant : 470–1000 µF [estimé]) | Réservoir du rail 5 V (le plus haut) | ☐ | ☐ |

C2 n'est pas posé sur n3pp : il alimente les servos du tracker, et n3pp n'en a pas.

**Pour aller plus loin.** C14 (220 µF) est posé derrière la diode D5, du côté DevKit. Il amortit les creux du rail 5 V quand Q7 se ferme. Sur msp1, la simulation donne un 3,3 V du DevKit stable à 3,30 V avec C14 ; elle n'a pas été faite pour n3pp. [RELIRE OLIV] [à vérifier]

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
| JP1 | parqué en 2-3 | ☐ | ☐ |
| JP12 | 2-3 (100 k) | ☐ | ☐ |
| JP20 | fermé (1-2) | ☐ | ☐ |
| JP22 | posé (1-2) : jamais d'USB avec le chargeur | ☐ | ☐ |
| JP5, JP13, JP14, JP15, JP16, JP17, JP18, JP19, JP21 | aucun cavalier | ☐ j'ai vérifié | — |

Quatre capuchons. Gardes-en deux de rechange. [RELIRE POLARITÉ — OPUS : pour JP1, JP12 et JP22]

- ☐ J'ai vérifié chaque cavalier avec le contrôle C5 du Guide commun et le tableau de l'ouverture.
- ☐ JP22 est posé : j'ai collé sur le boîtier l'étiquette « débrancher le chargeur avant l'USB ». [à vérifier : étiquette proposée dans le dépôt, pas encore faite]

### Les entretoises

Six trous M3 aux coins et sur les bords. Chaque trou reçoit une vis M3 et une entretoise (H1, H2, H3, H4, H6, H7). Elles tiennent la carte dans le boîtier.

- ☐ J'ai mis une vis M3 et une entretoise dans chacun des six trous.
- ☐ Pas encore reçues, je reviens plus tard.

![Étape 8 : supports du DevKit, cavaliers, entretoises](etape-8-devkit-cavaliers-entretoises.png)

## Contrôles avant mise sous tension, version n3pp

Les contrôles C1 à C9 sont décrits dans la section 7 du Guide commun. Fais-les dans l'ordre. Voici ce qui change pour n3pp. [RELIRE POLARITÉ — OPUS : pour C2, C3, C4, C5 et C7]

:::olu grave
Consigne : la carte reste débranchée tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte.
:::

| Contrôle | Ce qui est propre à n3pp |
|---|---|
| C2. Sens des diodes | D5, D12, D11 (trois diodes). D8 et D9 ne sont pas posées. |
| C3. Sens des électrolytiques | C1, C11, C12, C14 (quatre condensateurs). C2 et C5 ne sont pas posés. |
| C4. Pièces à trois pattes | Q7 et Q12 portent « IRF4905 » ; U1 porte « LD1117 » ; Q8 porte « BC337 ». Q11 n'est pas posé. |
| C5. Cavaliers | JP1 en 2-3, JP12 en 2-3, JP20 fermé, **JP22 posé**. JP5, JP13 à JP19 et JP21 sans cavalier. |
| C7. Polarité et tension | Le chargeur donne 5,0 V sur sa fiche, mesuré au multimètre, hors de la carte, avant d'être branché sur J2. Le centre de la fiche est le +. Lis l'étiquette : un bloc 12 V a la même fiche. [RELIRE OLIV] [à vérifier avec ton chargeur réel] |
| C8. Sans DevKit | TP2 (+5V) est légèrement en dessous de la tension du chargeur. TP3 (+3V3_SW) lit 0 V : JP1 est parqué en 2-3 et le GPIO13 est absent, donc le rail capteurs est coupé. [à vérifier : seuls les chiffres de msp1 sont simulés] |
| C9. Avec le DevKit | TP2 proche de 5,0 V et TP4 proche de 3,30 V [estimé, non simulé pour n3pp]. **Pas de câble USB tant que le chargeur est branché : JP22 est posé.** |

Pour téléverser un programme. Quand tu veux téléverser un programme ou lire le moniteur série, débranche d'abord le chargeur, puis branche l'USB. Rebranche le chargeur seulement après avoir débranché l'USB. [RELIRE OLIV]

**Au premier allumage, le fil de J25.** Après C9, relie J25-1 au +5V de J18-1 par un fil. Regarde si le firmware reste éveillé. [à vérifier au premier allumage]

- ☐ C1 à C9 sont cochés dans le Guide commun.
- ☐ Les points du tableau ci-dessus, propres à n3pp, sont faits.
- ☐ La page « À reprendre » ne contient aucune pièce qui touche à l'alimentation.

![Contrôles avant mise sous tension : points de test et JP22](controles.png)

## À reprendre

Pour chaque pièce « pas encore reçue », coche la case en face de sa ligne. Quand elle arrive, retourne à la page de son étape, pose-la, puis coche « posée ».

**Règle.** Si une ligne marquée oui (elle touche à l'alimentation) est cochée « à reprendre » et n'est pas encore posée, la mise sous tension est interdite : ni chargeur, ni DevKit, ni USB.

:::olu content
Tout ce qui reste est sur cette page. Une ligne à la fois : quand elle est posée, tu coches, et la liste raccourcit.
:::

| Pièce(s) | Étape | Touche à l'alimentation | À reprendre | Reçue et posée |
|---|---|---|---|---|
| R1 (470 Ω) | 1 | non | ☐ | ☐ |
| R34 (1 kΩ) | 1 | oui | ☐ | ☐ |
| R49, R50 à R54 (1 kΩ) | 1 | non | ☐ | ☐ |
| R25, R26 (4,7 kΩ) | 1 | non | ☐ | ☐ |
| R5, R23, R27 (10 kΩ) | 1 | non | ☐ | ☐ |
| R48 (10 kΩ) | 1 | oui | ☐ | ☐ |
| R39 (18 kΩ) | 1 | non | ☐ | ☐ |
| R35, R57 (100 kΩ) | 1 | oui | ☐ | ☐ |
| R38, R58 (100 kΩ) | 1 | non | ☐ | ☐ |
| D5 | 1 | oui | ☐ | ☐ |
| D12 | 1 | oui | ☐ | ☐ |
| D11 | 1 | non | ☐ | ☐ |
| C3, C4, C6 à C10, C13 (100 nF) | 2 | non | ☐ | ☐ |
| JP1 (embase) | 3 | oui | ☐ | ☐ |
| JP22 (embase) | 3 | oui | ☐ | ☐ |
| JP5, JP12 à JP21 (embases) | 3 | non | ☐ | ☐ |
| J17, J20 (barrettes) | 3 | non | ☐ | ☐ |
| J13, J21 (supports femelles) | 3 | non | ☐ | ☐ |
| Q8 | 4 | oui | ☐ | ☐ |
| TP1, TP2, TP3, TP4 | 4 | oui | ☐ | ☐ |
| J1 (bornier) | 5 | oui | ☐ | ☐ |
| J2 (jack) | 5 | oui | ☐ | ☐ |
| J10, J12, J18, J19, J25, J31 à J34, J39 (borniers) | 5 | non | ☐ | ☐ |
| Q7, Q12, U1 | 6 | oui | ☐ | ☐ |
| C1, C11, C12, C14 | 7 | oui | ☐ | ☐ |
| Supports du DevKit (2 × 19 broches) | 8 | non | ☐ | ☐ |
| Cavalier de JP22 (capuchon) | 8 | oui | ☐ | ☐ |
| Cavaliers de JP1, JP12, JP20 (capuchons) | 8 | non | ☐ | ☐ |
| Vis et entretoises M3 (H1 à H4, H6, H7) | 8 | non | ☐ | ☐ |

La liste des pièces qui touchent à l'alimentation est celle du Guide commun, section 8, validée par Oliv le 07/12/2026. J2 s'y ajoute pour n3pp : c'est la prise du chargeur.

- ☐ Une ligne **oui** reste non posée : je ne branche pas.
- ☐ Toutes les lignes **oui** sont posées : je passe aux contrôles C1 à C9.

![À reprendre : emplacements restés vides, repérés en pointillé](etape-1-a-reprendre.png)
