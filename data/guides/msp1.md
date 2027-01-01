---
profil: msp1
titre: "Guide de soudure msp1 — station météo et tracker solaire"
source:
  doc: https://claude.ai/artifact/7qKH2kTHuXUTgXr6UwrwLp
  revision: 25
  lu_le: 2026-12-08
---

## Ouverture : ce que tu poses sur msp1

msp1 est la station météo avec un tracker solaire. Elle fonctionne sur une pile 18650 rechargée par un panneau. La carte reçoit du 5,2 V d'un module « boost » placé hors de la carte. Ce guide renvoie au **Guide commun** pour les gestes de soudure, les pièces qui ont un sens et les contrôles. Lis le guide commun d'abord.

:::olu point
Une station météo qui dort presque tout le temps et se réveille pour mesurer. Sa carte est la plus petite des quatre : 86 repères à poser.
:::

### Ce qui est posé, ce qui reste vide

| Zone | Posé sur msp1 | Laissé vide sur msp1 |
|---|---|---|
| Entrée 5 V | J1 (bornier), Q12, R57, D12, C1 | J2 (jack) |
| Vers le DevKit | D5, C14, embase JP22 | — |
| Rail capteurs (3,3 V coupé en sommeil) | Q7, Q8, R34, R35, R48, U1, C11, C12 | — |
| Servos du tracker | J15, J16, R20, R21, C2 (100 µF) | — |
| Mesure de la cellule | J25, R38, R58, R39, R49, C13, D11, JP12 | — |
| Capteurs | J10, J11, J12, J13, J21, J29, J30, J31 à J34, R23, R24, R25, R26, R43 à R47, R50 à R54, C3, C4, C6 à C10 | R27 (LDR de la serre), J14, J22, J28 |
| Rail et service | J17, J18, J19, J20, TP1 à TP4 | — |
| Relais, sondes HC-SR04, 12 V | rien | J39 à J44, JP5 à JP10, R1 à R8, R28, R29, R31, R32, J7 à J9, R14 à R19, J26, J36, J37, Q11, D8, D9, R40, C5, LED5, R13 |

msp1 n'a aucun relais. Les six canaux de commande de la carte restent vides. [RELIRE OLIV]

### Les cavaliers de msp1

Les embases de JP1, JP12, JP13 à JP22 se soudent toutes. Les capuchons se posent selon ce tableau, à la dernière étape.

| Cavalier | Position sur msp1 | Pourquoi |
|---|---|---|
| JP1 | **parqué en 2-3** | le rail capteurs est coupé pendant le sommeil |
| JP12 | **2-3 (100 k)** | la tension de la cellule 1S est lue par un diviseur 100 k / 100 k |
| JP16, JP17, JP18, JP19 | **fermés (1-2)** | les quatre LDR du tracker sur J31 à J34 |
| JP21 | **fermé (1-2)** | résistance de rappel du DHT extérieur (J30) |
| JP13, JP14, JP15, JP20 | sans cavalier | sans objet sur msp1 |
| JP22 | **sans cavalier** | la source est réglée à 5,2 V ; l'USB du DevKit est permis en même temps [simulé] |

Une barrette sans capuchon est une position valide, pas un oubli.

### La source

Tout ce qui alimente la carte est **hors carte** : panneau, chargeur TP4056, pile 18650, module boost. Le boost se règle **à 5,2 V au multimètre avant de le brancher sur J1**. Sa sortie 5,2 V sert à compenser la chute de la diode D5, qui coûte 0,3 à 0,45 V [simulé]. [RELIRE OLIV]

### Sécurité

- ☐ Seule la sortie du boost réglé à 5,2 V va sur J1. [RELIRE POLARITÉ — OPUS]
- ☐ Le boost n'est branché sur J1 qu'après le réglage à 5,2 V et après les contrôles du guide commun : C1 à C7 d'abord, carte débranchée ; puis le boost est branché pour C8 et C9, sous la surveillance d'un adulte.
- ☐ Le panneau ne se branche jamais sur J25 : J25 lit la tension de la pile, il ne la charge pas. La diode D11 limite les dégâts d'une erreur, elle ne l'autorise pas.

![Ouverture : carte msp1, pièces posées en couleur, pièces vides en gris](etape-0-ouverture.png)

## Étape 1 : résistances et diodes

Ce sont les pièces les plus basses. On les soude en premier, la carte à plat sur la table. Les résistances n'ont pas de sens. Les trois diodes en ont un : lis la section 5.1 du Guide commun avant de les poser.

:::olu travail
24 résistances, trois diodes. Une valeur à la fois, et la carte se remplit toute seule.
:::

### Les 24 résistances

Pour chaque résistance, les gestes sont les mêmes :

- ☐ J'ai lu la valeur (bagues, tableau de la section 4 du Guide commun).
- ☐ J'ai placé la résistance à plat, pattes dans les deux trous.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures à la loupe.

Coche la case de chaque résistance dans les tableaux. Une résistance qui manque se coche « pas encore reçue » : passe à la suivante.

| Valeur | Réf. | Quantité | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| 220 Ω (tolérant : 100–470 Ω [estimé]) | R20, R21 | 2 | Série sur le signal de chaque servo du tracker [RELIRE OLIV] | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–4,7 kΩ [estimé]) | R34 | 1 | Limite le courant du GPIO13 vers la base de Q8 | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R49 | 1 | Série sur la mesure de la cellule (ADC_VBAT) | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R50, R51, R52, R53 | 4 | Série sur les quatre entrées analogiques (protection du GPIO, fils longs) | ☐ | ☐ |
| 1 kΩ (tolérant : 470 Ω–2,2 kΩ [estimé]) | R54 | 1 | Série sur l'entrée analogique E (protection du GPIO, fils longs) | ☐ | ☐ |
| 4,7 kΩ (tolérant : 2,2–4,7 kΩ [estimé]) | R24 | 1 | Rappel du bus 1-Wire de la sonde DS18B20 | ☐ | ☐ |
| 4,7 kΩ (tolérant : 2,2–10 kΩ, ne pas descendre sous 2,2 kΩ [estimé]) | R25, R26 | 2 | Rappels du bus I2C (SDA et SCL) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–10 kΩ [estimé]) | R23 | 1 | Rappel de la donnée du DHT11 | ☐ | ☐ |
| 10 kΩ (précis : 10 kΩ, 5 % suffit [à vérifier]) | R43, R44, R45, R46 | 4 | Bas de pont des quatre LDR du tracker (actifs avec JP16 à JP19 fermés) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–10 kΩ [estimé]) | R47 | 1 | Rappel du DHT extérieur (actif avec JP21 fermé) | ☐ | ☐ |
| 10 kΩ (tolérant : 4,7–47 kΩ [estimé]) | R48 | 1 | Garde Q8 éteint tant que le GPIO13 flotte : le rail capteurs reste coupé | ☐ | ☐ |
| 18 kΩ (tolérant : toute valeur, hors circuit, quand JP12 est en 2-3 [calculé]) | R39 | 1 | Bas de pont du profil 12 V : posée mais **inactive** sur msp1, JP12 en 2-3 l'ignore | ☐ | ☐ |
| 100 kΩ (tolérant : 47–220 kΩ [estimé]) | R35 | 1 | Tire la grille de Q7 vers +5V : Q7 est ouvert par défaut, le rail capteurs est coupé | ☐ | ☐ |
| 100 kΩ (précis : 100 kΩ ±1 % conseillé [calculé]) | R38, R58 | 2 | Diviseur 100 k / 100 k : la tension de la cellule 4,2 V devient 2,10 V pour l'ADC [calculé] | ☐ | ☐ |
| 100 kΩ (tolérant : 47–470 kΩ [estimé]) | R57 | 1 | Tient la grille de Q12 (protection contre l'inversion) à la masse | ☐ | ☐ |

Total : 2 + 7 + 3 + 7 + 1 + 4 = 24 résistances. [RELIRE OLIV : pour les rôles]

**Pourquoi ces valeurs ?** Les valeurs banales (1 kΩ en série, 4,7 kΩ et 10 kΩ en rappel) sont des usages courants. Une valeur compte vraiment : le diviseur R38 / R58, parce que l'entrée analogique de l'ESP32 ne doit pas voir plus de 3,3 V. La cellule monte à 4,2 V, le diviseur la ramène à la moitié. [RELIRE OLIV]

**Précises ou tolérantes ?** Sur msp1, les résistances précises sont R38 et R58 (100 kΩ ±1 % conseillé [calculé]) et R43 à R46 (10 kΩ, 5 % suffit [à vérifier]) : pour celles-là, on respecte la valeur (ou le rapport) indiquée, sans valeur voisine. Les 18 autres résistances sont tolérantes : la plage acceptée est écrite entre parenthèses derrière la valeur dans le tableau, et la fiche de chaque pièce explique pourquoi.

> **Pour aller plus loin.** Le diviseur 100 k / 100 k donne 4,2 V × 100 / (100 + 100) = 2,10 V [calculé]. Il laisse passer en permanence 4,2 V / 200 kΩ ≈ 21 µA [calculé], un courant que le boost et la pile paient même en sommeil. [RELIRE OLIV]

![Étape 1 : résistances et diodes](etape-1-resistances-diodes.png)

### Les trois diodes

[RELIRE POLARITÉ — OPUS] Avant chaque diode, fais les trois gestes de la section 5 du Guide commun : repérer la marque K de la carte, repérer la bague de la pièce, enfiler pour que les deux soient du même côté.

:::olu vigilant
Consigne : une diode se pose dans un seul sens. Vérifie la bague avant de souder.
:::

**D5 — 1N5822** (grosse diode Schottky, entre le rail +5V et la broche 5 V du DevKit)

Rôle : elle empêche l'USB du DevKit de remonter dans la source de la carte. Elle coûte 0,3 à 0,45 V [simulé]. C'est pour ça que le boost est réglé à 5,2 V. Sa cathode (K, la bague) va côté DevKit (VIN_5V), son anode côté +5V.

- ☐ J'ai repéré la marque K de D5 sur la carte. [à vérifier sur la carte réelle]
- ☐ J'ai repéré la bague de la 1N5822.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes (trou de 1,6 mm, patte plus épaisse : chauffe un peu plus longtemps).
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. **Cette pièce touche à l'alimentation.**

[PHOTO D5 sur la carte — à prendre par Oliv]

**D12 — TVS 1.5KE6.8A** (grosse diode, sur le rail +5V)

Rôle : elle écrase une surtension brève ou une inversion résiduelle sur le rail 5 V. Sa cathode (K, la bague) est reliée au rail +5V.

- ☐ J'ai repéré la marque K de D12 sur la carte. [à vérifier]
- ☐ J'ai repéré la bague de la TVS.
- ☐ Je l'ai enfilée, bague et K du même côté.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçue, je reviens plus tard. **Cette pièce touche à l'alimentation.**

[PHOTO D12 sur la carte — à prendre par Oliv]

**D11 — BAT85** (petite diode en verre, sur la mesure de la cellule)

Rôle : si le panneau est branché par erreur sur J25, elle limite la tension qui arrive sur l'ADC. La carte a deux empreintes pour D11 : tu soudes la diode traversante, et tu laisses les deux petites pastilles CMS vides.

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
Huit disques identiques. Compte-les avant de commencer : si tu en as moins de huit, coche la case « pas encore reçu » pour les derniers.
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
| C6, C7, C8, C9 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtrent chacune l'une des quatre entrées analogiques A à D (LDR du tracker) | ☐ | ☐ |
| C10 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre l'entrée analogique E (module d'humidité du sol) | ☐ | ☐ |
| C13 | 100 nF (tolérant : 100–470 nF [estimé]) | Filtre la mesure de la cellule (ADC_VBAT) | ☐ | ☐ |

Total : 1 + 1 + 4 + 1 + 1 = 8 condensateurs. [RELIRE OLIV : pour les rôles]

**Pourquoi 100 nF ?** C'est la valeur habituelle d'un découplage ou d'un filtre sur une entrée analogique. Aucun calcul spécifique n'est noté dans le dépôt. [RELIRE OLIV]

![Étape 2 : condensateurs céramiques 100 nF](etape-2-condensateurs-ceramiques.png)

## Étape 3 : barrettes, embases de cavaliers et supports femelles

Ces pièces viennent de longues barrettes de 40 broches que tu coupes à la longueur voulue. Elles se soudent une broche d'abord, pour contrôler qu'elles sont droites (section 6 du Guide commun).

:::olu travail
Une barrette droite, c'est une barrette qui a eu droit à une seule soudure d'essai avant les autres.
:::

**Couper une barrette** : compte les broches dont tu as besoin, plie la barrette à l'endroit voulu ou coupe avec la pince, et lime si besoin. Une barrette femelle perd une broche à chaque coupe. [RELIRE OLIV]

### Embases pour cavaliers (12)

Pour chaque embase :

- ☐ J'ai coupé la bonne longueur (2 ou 3 broches).
- ☐ Je l'ai enfichée, la partie longue des broches côté cuivre.
- ☐ J'ai soudé une seule broche.
- ☐ J'ai vérifié qu'elle est droite et plaquée. Sinon, je réchauffe cette broche et je la redresse.
- ☐ J'ai soudé les autres broches.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| JP1 | 3 | Coupe le rail capteurs pendant le sommeil (parqué en 2-3 sur msp1) | ☐ | ☐ |
| JP12 | 3 | Choisit le diviseur de la mesure de cellule (2-3 = 100 k sur msp1) | ☐ | ☐ |
| JP13, JP14, JP15 | 2 chacune | Ponts d'écho des sondes HC-SR04 (sans objet sur msp1, sans cavalier) | ☐ | ☐ |
| JP16, JP17, JP18, JP19 | 2 chacune | Branchent les bas de pont des LDR du tracker (fermés sur msp1) | ☐ | ☐ |
| JP20 | 2 | Bas de pont de la LDR de la serre (sans objet sur msp1, sans cavalier) | ☐ | ☐ |
| JP21 | 2 | Rappel du DHT extérieur (fermé sur msp1) | ☐ | ☐ |
| JP22 | 2 | Court-circuite la diode D5 (sans cavalier sur msp1). **Touche à l'alimentation.** | ☐ | ☐ |

JP1 touche aussi à l'alimentation. Les embases JP13, JP14, JP15 et JP20 se soudent même si tu ne poses pas de cavalier : la carte reste la même pour tous les profils.

### Barrettes mâles

Mêmes gestes. Ces quatre barrettes restent ouvertes : on y branche des fils Dupont, ou le servo.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J15 | 3 | Servo gauche-droite du tracker (1 = signal, 2 = 5 V commuté, 3 = masse) | ☐ | ☐ |
| J16 | 3 | Servo haut-bas du tracker (même ordre) | ☐ | ☐ |
| J17 | 6 | Header de service : 3,3 V, masse, EN, RX0, TX0, 5 V | ☐ | ☐ |
| J20 | 6 | Rail Dupont : 5 V (1-2), masse (3-4), 3,3 V commuté (5-6) | ☐ | ☐ |

### Supports femelles (petites barrettes creuses)

Mêmes gestes, mais ces supports se soudent avec la partie creuse vers le haut.

| Réf. | Broches | Rôle | Posée | Pas encore reçue |
|---|---|---|---|---|
| J13 | 4 | Support de l'écran OLED : masse, 3,3 V, SCL, SDA | ☐ | ☐ |
| J21 | 4 | Port I2C libre (par exemple pour un BME280) : même ordre | ☐ | ☐ |

[À VÉRIFIER avec ton écran OLED réel] L'ordre des broches des modules OLED varie d'un fournisseur à l'autre. Compare l'ordre sur ton module à l'ordre ci-dessus **avant** de le brancher.

![Étape 3 : embases, barrettes et supports](etape-3-barrettes.png)

## Étape 4 : transistor Q8 et points de test

:::olu vigilant
Consigne : Q8 a trois pattes différentes. Contrôle le sens avant de souder.
:::

### Q8 — BC337-40 (petit transistor noir, boîtier TO-92)

[RELIRE POLARITÉ — OPUS]

Rôle : Q8 est le petit transistor qui commande Q7. Le GPIO13 du DevKit lui parle, via R34. Quand le GPIO13 est à l'état haut, Q8 conduit, Q7 conduit, et le rail capteurs est alimenté. Quand le GPIO13 flotte ou dort, R48 garde Q8 éteint : le rail reste coupé. Q8 **touche à l'alimentation**.

Sur la carte, l'ordre des pattes est sérigraphié : **C, B, E** (de gauche à droite sur la carte, pattes 1, 2, 3). [à vérifier sur la carte réelle]

- ☐ J'ai lu « BC337 » sur la pièce (pas un autre transistor).
- ☐ J'ai repéré sur la carte l'ordre C, B, E et le dessin du boîtier.
- ☐ J'ai repéré la face plate de la pièce et je l'ai orientée comme le dessin de la carte. [à vérifier]
- ☐ J'ai enfilé les trois pattes sans les croiser.
- ☐ J'ai soudé les trois pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures (trois pattes proches : pas de pont d'étain).
- ☐ Pas encore reçu, je reviens plus tard. **Cette pièce touche à l'alimentation.**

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

Les quatre points de test **touchent à l'alimentation** : sans eux, tu ne peux pas faire les contrôles du Guide commun.

![Étape 4 : Q8 et TP1 à TP4](etape-4-q8-points-de-test.png)

## Étape 5 : borniers à vis

Treize borniers à vis (pas de 5,08 mm) : cinq à 2 plots et huit à 3 plots. C'est là que se vissent les fils des capteurs et de l'alimentation. Un bornier n'a pas de polarité, mais il a un sens de pose : le trou où entre le fil doit regarder le bord de la carte. Les capteurs se branchent **après** les contrôles : ne visse aucun fil maintenant.

:::olu travail
Treize borniers, trois gestes : bon côté, bien plaqué, deux extrémités d'abord.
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
| J1 | 2 | +5V, GND | la sortie du boost 5,2 V. **Touche à l'alimentation.** | ☐ | ☐ |
| J10 | 3 | 3,3 V, DATA, GND | le DHT11 intérieur | ☐ | ☐ |
| J11 | 3 | 3,3 V, DATA, GND | la sonde de sol DS18B20 | ☐ | ☐ |
| J12 | 2 | 3,3 V, ADC | le module d'humidité du sol (il n'a pas de borne GND : prends la masse sur un bornier voisin) | ☐ | ☐ |
| J18 | 2 | +5V, GND | distribution du 5 V | ☐ | ☐ |
| J19 | 2 | +3V3_SW, GND | distribution du 3,3 V des capteurs | ☐ | ☐ |
| J25 | 2 | VBAT+, GND | le + de la pile 18650, pour mesurer sa tension | ☐ | ☐ |
| J29 | 3 | 3V3_SW, DO, GND | le module de pluie | ☐ | ☐ |
| J30 | 3 | 3V3_SW, DATA, GND | le DHT extérieur | ☐ | ☐ |
| J31, J32, J33, J34 | 3 chacun | 3V3_SW, SIG, GND | les quatre LDR du tracker | ☐ | ☐ |

[RELIRE OLIV : pour les rôles] J1 est le seul bornier qui touche à l'alimentation. J25 : il ne doit jamais recevoir le panneau (voir l'ouverture).

![Étape 5 : borniers à vis](etape-5-borniers.png)

## Étape 6 : Q7, Q12 et U1 (boîtiers TO-220)

[RELIRE POLARITÉ — OPUS : toute cette étape] Lis d'abord la section 5.3 du Guide commun.

Trois pièces de même forme (un petit bloc noir avec une languette métallique) : deux MOSFET IRF4905 (Q7 et Q12) et un régulateur LD1117V33 (U1). **Elles se ressemblent. Lis le texte imprimé sur chaque pièce avant de la poser.**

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
- ☐ Pas encore reçue, je reviens plus tard. **Ces trois pièces touchent à l'alimentation.**

| Réf. | Pièce à lire sur le boîtier | Ordre des pattes sur la carte (1, 2, 3) | Rôle en une phrase | Posée | Pas encore reçue |
|---|---|---|---|---|---|
| Q7 | IRF4905 | G, D, S | Interrupteur du rail capteurs : il coupe le 5 V des capteurs et des servos pendant le sommeil (JP1 en 2-3) | ☐ | ☐ |
| Q12 | IRF4905 | G, D, S | Protège l'entrée 5 V : si la source est branchée à l'envers, rien ne passe [simulé] | ☐ | ☐ |
| U1 | LD1117V33 | **GND, OUT, IN** (ce n'est pas un 78xx) | Régulateur 3,3 V du rail capteurs | ☐ | ☐ |

Q7 et Q12 portent le même texte, mais ils ne se posent pas au même endroit. Regarde la référence blanche à côté de chaque emplacement.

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

- ☐ J'ai lu la valeur **et la tension** sur le cylindre (par exemple « 100 µF 16 V »).
- ☐ J'ai repéré sur la carte la pastille carrée (le +). [à vérifier sur la carte réelle]
- ☐ J'ai repéré sur la pièce la bande − et la patte la plus longue (le +).
- ☐ Je l'ai enfilé : la bande − du côté opposé à la pastille carrée.
- ☐ J'ai plaqué le cylindre contre la carte.
- ☐ J'ai soudé les deux pattes.
- ☐ J'ai coupé les pattes.
- ☐ J'ai vérifié les soudures.
- ☐ Pas encore reçu, je reviens plus tard. **Ces pièces touchent à l'alimentation, sauf C2.**

[ATTENTION à vérifier avec tes pièces réelles] L'écart entre les trous de C2 et de C14 est de 3,5 mm sur la carte (empreinte pour un cylindre de 8 mm de diamètre). Un cylindre plus petit a parfois des pattes plus proches. S'il ne rentre pas, écarte doucement les pattes avec la pince plate, sans forcer. Si c'est impossible, ne force pas : note-le et dis-le. [à vérifier]

| Réf. | Valeur et tension | Rôle en une phrase | Posé | Pas encore reçu |
|---|---|---|---|---|
| C11 | 10 µF / 25 V (tolérant : 10–100 µF [estimé]) | Entrée du régulateur 3,3 V U1 | ☐ | ☐ |
| C12 | 100 µF / 16 V (tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]) | Sortie du régulateur U1 : un LD1117 exige au moins 10 µF en électrolytique pour rester stable | ☐ | ☐ |
| C2 | **100 µF / 16 V** (précis : 100 µF, ne pas augmenter [simulé]) | Réservoir des servos du tracker. La sérigraphie de la carte indique « 470u/16V » : sur msp1, tu poses un 100 µF / 16 V [RELIRE — signalé par la session des visuels 3D, 07/12/2026] | ☐ | ☐ |
| C14 | 220 µF / 16 V (tolérant : 100–470 µF [estimé]) | Tient le DevKit pendant les creux du rail 5 V, à la fermeture de Q7 [simulé] | ☐ | ☐ |
| C1 | 1000 µF / 16 V (tolérant : 470–1000 µF [estimé]) | Réservoir du rail 5 V (le plus haut) | ☐ | ☐ |

**Pourquoi C2 vaut 100 µF sur msp1 et pas 470 µF ?** À chaque réveil, Q7 se ferme sur C2 vide, et le rail 5 V chute un instant. Avec C14 posé et le boost réglé à 5,2 V (limité à 1 A), le 3,3 V du DevKit reste à 3,30 V avec 100 µF ; avec 470 µF, il descend à 3,05-3,10 V [simulé]. [RELIRE — corrigé par relecture] La valeur 100 µF est validée par Oliv le 07/12/2026. Le démarrage d'un servo avec 100 µF n'est pas encore vérifié : regarde-le à la première mise sous tension. [à vérifier]

> **Pour aller plus loin.** C14 (220 µF) est posé derrière la diode D5, du côté DevKit. Sans lui, avec C2 à 470 µF et un boost 5,1 V limité à 1 A, le 3,3 V du DevKit descend jusqu'à 2,16 V et reste sous 3,0 V pendant 2 ms [simulé]. [RELIRE — corrigé par relecture] [RELIRE OLIV]

[PHOTO un électrolytique de chaque valeur avec sa bande − — à prendre par Oliv]

![Étape 7 : condensateurs électrolytiques](etape-7-electrolytiques.png)

## Étape 8 : supports du DevKit, cavaliers, entretoises

C'est la dernière étape de soudure. Les supports du DevKit gênent l'accès aux autres soudures : c'est pour ça qu'on les pose en dernier. Tu peux faire cette étape même si d'autres pièces sont « à reprendre », mais **pas** quand une pièce que tu dois encore souder se trouve sous un support.

:::olu travail
Dernière ligne droite. Les supports d'abord, les cavaliers ensuite, la carte est prête à être contrôlée.
:::

### Les deux supports du DevKit (A1)

Deux barrettes femelles de 19 broches. Le DevKit s'enfiche dedans ; il n'est **jamais soudé**.

**Choisir la rangée de droite.** La carte a deux positions pour la rangée de droite. Pour le DevKit d'Oliv, l'écart est de 25,4 mm (1 pouce) [mesuré par Oliv, 07/12/2026]. Choisis la position à 25,4 mm. Si ton DevKit est d'un autre modèle, mesure d'abord (22,86 mm est l'autre position possible).

- ☐ J'ai mesuré l'écart entre les deux rangées de broches de mon DevKit : 25,4 mm (1 pouce) ou 22,86 mm.
- ☐ J'ai choisi la rangée de droite correspondante sur la carte.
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
| JP16 | fermé (1-2) | ☐ | ☐ |
| JP17 | fermé (1-2) | ☐ | ☐ |
| JP18 | fermé (1-2) | ☐ | ☐ |
| JP19 | fermé (1-2) | ☐ | ☐ |
| JP21 | fermé (1-2) | ☐ | ☐ |
| JP13, JP14, JP15, JP20, JP22 | **aucun cavalier** | ☐ j'ai vérifié | — |

Sept capuchons. Gardes-en deux de rechange. [RELIRE POLARITÉ — OPUS : pour JP1, JP12 et JP22]

- ☐ J'ai vérifié chaque cavalier avec le contrôle C5 du Guide commun et le tableau de l'ouverture.
- ☐ **JP22 reste sans cavalier.**

### Les entretoises

Six trous M3 aux coins et sur les bords. Chaque trou reçoit une vis M3 et une entretoise (H1, H2, H3, H4, H6, H7). Elles tiennent la carte dans le boîtier.

- ☐ J'ai mis une vis M3 et une entretoise dans chacun des six trous.
- ☐ Pas encore reçues, je reviens plus tard.

![Étape 8 : supports du DevKit, cavaliers, entretoises](etape-8-devkit-cavaliers-entretoises.png)

## Contrôles avant mise sous tension, version msp1

Les contrôles C1 à C9 sont décrits dans la section 7 du **Guide commun**. Fais-les dans l'ordre. Voici ce qui change pour msp1. [RELIRE POLARITÉ — OPUS : pour C2, C3, C4, C5 et C7]

:::olu grave
Consigne : la carte reste débranchée tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte.
:::

| Contrôle | Ce qui est propre à msp1 |
|---|---|
| C2. Sens des diodes | D5, D12, D11 (trois diodes). D8 et D9 ne sont pas posées. |
| C3. Sens des électrolytiques | C1, C2, C11, C12, C14 (cinq condensateurs). C5 n'est pas posé. |
| C4. Pièces à trois pattes | Q7 et Q12 portent « IRF4905 » ; U1 porte « LD1117 » ; Q8 porte « BC337 ». Q11 n'est pas posé. |
| C5. Cavaliers | JP1 en 2-3, JP12 en 2-3, JP16 à JP19 et JP21 fermés, **JP22 sans cavalier**. |
| C7. Polarité et tension | Le boost est réglé à **5,2 V** au multimètre, **hors de la carte**, avant d'être branché sur J1. [RELIRE OLIV] |
| C8. Sans DevKit | TP2 (+5V) est légèrement en dessous de 5,2 V. TP3 (+3V3_SW) lit **0 V** : JP1 est parqué en 2-3 et le GPIO13 est absent, donc le rail capteurs est coupé [simulé]. |
| C9. Avec le DevKit | TP2 ≈ 5,1 V et TP4 ≈ 3,30 V [simulé]. Branche aussi le câble USB du DevKit : c'est permis, JP22 étant sans cavalier [simulé]. |

**Un test de plus, à faire une fois, après C9.** Débranche la source, laisse l'USB branché : le DevKit doit rester allumé et TP2 doit tomber à 0 V. [à vérifier sur la première carte, MODULES_RELAIS.md]

**Au premier réveil.** Regarde un servo au démarrage : C2 vaut 100 µF, le démarrage n'est pas simulé. [à vérifier]

- ☐ C1 à C9 sont cochés dans le Guide commun.
- ☐ Les points du tableau ci-dessus, propres à msp1, sont faits.
- ☐ La page « À reprendre » ne contient aucune pièce qui touche à l'alimentation.

![Contrôles avant mise sous tension : points de test et JP22](controles.png)

## À reprendre

Pour chaque pièce « pas encore reçue », coche la case en face de sa ligne. Quand elle arrive, retourne à la page de son étape, pose-la, puis coche « posée ».

**Règle.** Si une ligne marquée **oui** (elle touche à l'alimentation) est cochée « à reprendre » et n'est pas encore posée, **la mise sous tension est interdite** : ni source, ni DevKit, ni USB.

:::olu content
Tout ce qui reste est sur cette page. Une ligne à la fois : quand elle est posée, tu coches, et la liste raccourcit.
:::

| Pièce(s) | Étape | Touche à l'alimentation | À reprendre | Reçue et posée |
|---|---|---|---|---|
| R20, R21 (220 Ω) | 1 | non | ☐ | ☐ |
| R34 (1 kΩ) | 1 | **oui** | ☐ | ☐ |
| R49, R50 à R54 (1 kΩ) | 1 | non | ☐ | ☐ |
| R24, R25, R26 (4,7 kΩ) | 1 | non | ☐ | ☐ |
| R23, R43 à R47 (10 kΩ) | 1 | non | ☐ | ☐ |
| R48 (10 kΩ) | 1 | **oui** | ☐ | ☐ |
| R39 (18 kΩ) | 1 | non | ☐ | ☐ |
| R35, R57 (100 kΩ) | 1 | **oui** | ☐ | ☐ |
| R38, R58 (100 kΩ) | 1 | non | ☐ | ☐ |
| D5 | 1 | **oui** | ☐ | ☐ |
| D12 | 1 | **oui** | ☐ | ☐ |
| D11 | 1 | non | ☐ | ☐ |
| C3, C4, C6 à C10, C13 (100 nF) | 2 | non | ☐ | ☐ |
| JP1 (embase) | 3 | **oui** | ☐ | ☐ |
| JP22 (embase) | 3 | **oui** | ☐ | ☐ |
| JP12, JP13 à JP21 (embases) | 3 | non | ☐ | ☐ |
| J15, J16, J17, J20 (barrettes) | 3 | non | ☐ | ☐ |
| J13, J21 (supports femelles) | 3 | non | ☐ | ☐ |
| Q8 | 4 | **oui** | ☐ | ☐ |
| TP1, TP2, TP3, TP4 | 4 | **oui** | ☐ | ☐ |
| J1 (bornier) | 5 | **oui** | ☐ | ☐ |
| J10, J11, J12, J18, J19, J25, J29, J30, J31 à J34 (borniers) | 5 | non | ☐ | ☐ |
| Q7, Q12, U1 | 6 | **oui** | ☐ | ☐ |
| C1, C11, C12, C14 | 7 | **oui** | ☐ | ☐ |
| C2 | 7 | non | ☐ | ☐ |
| Supports du DevKit (2 × 19 broches) | 8 | non | ☐ | ☐ |
| Cavaliers (capuchons) | 8 | non | ☐ | ☐ |
| Vis M3 et entretoises (6) | 8 | non | ☐ | ☐ |

[RELIRE OLIV] La colonne « touche à l'alimentation » reprend la liste du Guide commun (section 8), à valider. C2 est marqué « non » : il est derrière Q7, du côté des servos.

- ☐ Une ligne **oui** reste non posée : je ne branche pas.
- ☐ Toutes les lignes **oui** sont posées : je passe aux contrôles C1 à C9.

![À reprendre : emplacements restés vides, repérés en pointillé](etape-1-a-reprendre.png)
