---
profil: commun
titre: "Guide commun de soudure — n3-universal rev 0.3"
source:
  doc: https://claude.ai/artifact/LwRBJa8wz5VzfiZ6rXPbrK
  revision: 19
  lu_le: 2026-12-08
---

## 1. Comment lire ce guide

Ce guide sert à toutes les cartes. Chaque profil (msp1, n3pp, ffp5cs 230 V, ffp5cs 12 V) a son propre guide, qui te dit quelles pièces poser et quelles pièces laisser vides. Ici, tu trouves ce qui est commun : l'outillage, les gestes, les pièces qui ont un sens, les contrôles.

**Les cases ☐.** Chaque étape est découpée en petits gestes. Coche chaque case quand le geste est fait. Les cases ne servent pas à avoir une note : elles servent à vérifier que chaque geste est bien fait.

**Une pièce manque ? Ce n'est pas grave.** Chaque pièce a une case « ☐ Pas encore reçue, je reviens plus tard ». Coche-la et passe à la pièce suivante. La page « À reprendre » (en fin de guide) liste les pièces qui restent à poser.

**L'ordre.** Tu peux faire les étapes dans le désordre sans risque, sauf quand le guide le dit. Exemple : les supports du DevKit se soudent en dernier, parce qu'ils gênent l'accès aux autres soudures.

**Une règle qui ne se négocie pas.** Les contrôles avant mise sous tension (section 7) ne se sautent pas. Tant qu'une pièce d'alimentation est dans « À reprendre », on ne branche pas la carte (section 8).

**Les étiquettes.** [mesuré] : mesuré sur une vraie pièce. [simulé] : calculé par simulation. [estimé] : ordre de grandeur. [à vérifier] : pas encore contrôlé. [RELIRE OLIV] et [RELIRE POLARITÉ — OPUS] sont des marques de relecture pour l'enseignant : elles disparaîtront du guide imprimé.

:::olu point
Une case, un geste. Quand tout est coché, tu avances ; quand une pièce manque, tu la notes et tu continues.
:::

[IMAGE étape 0 : vue d'ensemble de la carte, avec les repères des zones]

## 2. Outillage et sécurité de l'atelier

[RELIRE OLIV] Liste de départ, à compléter avec le matériel réel de l'atelier.

| Outil | À quoi il sert |
|---|---|
| Fer à souder réglable avec son support | Chauffer la patte et la pastille. Réglage de départ 330 à 350 °C [estimé] |
| Étain 0,8 mm avec flux | Faire la soudure |
| Éponge humide ou laine de laiton | Nettoyer la panne entre deux soudures |
| Pince coupante fine | Couper les pattes après soudure |
| Pince plate | Plier les pattes des résistances et des diodes |
| Lunettes de protection | Les pattes coupées sautent |
| Multimètre | Les contrôles de la section 7 |
| Loupe ou lampe | Vérifier les soudures |
| Petit tournevis plat | Visser les borniers |
| Embouts de câblage et pince à sertir | Fils souples sur borniers à vis |

[À COMPLÉTER : outils réels de l'atelier]

**Règles d'atelier**

- ☐ Le fer est toujours reposé sur son support, jamais sur la table.
- ☐ La panne chauffe : on ne la touche pas, même quand le fer est éteint depuis peu.
- ☐ On porte les lunettes quand on coupe des pattes.
- ☐ La pièce reste ventilée : on ne respire pas la fumée du flux.
- ☐ On se lave les mains en fin de séance.
- ☐ Un adulte est présent dans la pièce. [RELIRE OLIV]

:::olu vigilant
Consigne de sécurité : le fer à souder brûle. Repose-le sur son support à chaque pause.
:::

[IMAGE étape 0 bis : poste de soudure rangé, outils nommés]

## 3. Les gestes de soudure

Toutes les pièces de cette carte sont « traversantes » : la patte passe dans un trou, on soude de l'autre côté. Les gestes sont les mêmes pour toutes. Dans chaque étape des guides de profil, tu retrouveras ces six gestes.

1. ☐ **Enfiler.** La pièce se pose du côté des dessins blancs (la sérigraphie). Les pattes sortent de l'autre côté, côté cuivre.
2. ☐ **Plaquer.** Retourne la carte. Maintiens la pièce avec un doigt ou plie légèrement les pattes pour qu'elle ne tombe pas.
3. ☐ **Chauffer.** Pose la panne sur la patte et sur la pastille en même temps. Compte jusqu'à 2.
4. ☐ **Étain.** Touche la patte et la pastille avec l'étain, pas la panne. L'étain coule et forme un petit cône brillant. Retire l'étain, puis le fer.
5. ☐ **Couper.** Coupe la patte juste au-dessus de la soudure, lunettes sur le nez.
6. ☐ **Vérifier.** Regarde la soudure à la loupe.

**Une bonne soudure** est brillante, en forme de petit cône, et couvre toute la pastille. **Une mauvaise soudure** est une boule terne, ou un tas qui ne touche pas la pastille, ou un pont d'étain qui relie deux pastilles voisines. Une mauvaise soudure se refait : chauffe-la, retire l'excès avec la laine de laiton ou une pompe à dessouder, puis recommence. [RELIRE OLIV]

[PHOTO à prendre par Oliv : une bonne soudure, une soudure terne, un pont d'étain]

:::olu travail
Six gestes. Le plus important est le troisième : chauffer la patte ET la pastille, pas seulement l'une des deux.
:::

[IMAGE étape 3 : les six gestes en vignettes]

## 4. Lire une résistance et un condensateur

Les résistances n'ont pas de sens : tu peux les enfiler dans les deux directions. Mais elles ont une valeur, et la carte en utilise huit. Elles sont toutes à 4 bagues colorées (1/4 W, 5 %, bague dorée à droite). Lis de gauche à droite, la bague dorée à droite.

| Valeur | Bagues | Où sur la carte |
|---|---|---|
| 220 Ω | rouge, rouge, marron | R20, R21 (servos) |
| 470 Ω | jaune, violet, marron | R1 à R4, R28, R31 (commande des modules relais) |
| 1 kΩ | marron, noir, rouge | R13 à R16, R34, R49 à R54 |
| 2 kΩ | rouge, noir, rouge | R17 à R19 (HC-SR04) |
| 4,7 kΩ | jaune, violet, rouge | R24 à R26 (bus I2C et DS18B20) |
| 10 kΩ | marron, noir, orange | R5 à R8, R23, R27, R29, R32, R43 à R48 |
| 18 kΩ | marron, gris, orange | R39 |
| 100 kΩ | marron, noir, jaune | R35, R38, R40, R57, R58 |

[RELIRE OLIV] Les codes couleur sont ceux du standard à 4 bagues. Si une bague te paraît douteuse, mesure la résistance au multimètre (calibre Ω) : la valeur doit tomber à 5 % près.

**Pourquoi la valeur compte.** Une 470 Ω au lieu d'une 10 kΩ ne fait pas le même travail. Le guide de ton profil t'explique le rôle des valeurs importantes. Les valeurs banales sont regroupées en une phrase.

**Précise ou tolérante ?** Sur cette carte, chaque résistance et chaque condensateur est de l'une de ces deux sortes. Une valeur **précise** se respecte : c'est elle (ou le rapport entre deux résistances) qui fixe une mesure ou une tension, et une valeur voisine fausserait le résultat. Une valeur **tolérante** accepte une plage : toute valeur voisine, dans la plage écrite entre parenthèses à côté de la valeur principale, fait le même travail. Exemple : « 470 Ω (tolérant : 330–560 Ω [estimé]) » veut dire que 330, 390, 470 ou 560 Ω conviennent ; « 2 kΩ (précis : 2 kΩ, pas 2,2 kΩ [calculé]) » veut dire que la valeur voisine ne convient pas. Chaque plage porte son étiquette de preuve ([estimé], [simulé], [calculé], [à vérifier]). Pour une résistance précise « ±1 % », prends de préférence une résistance à 1 %, qui a cinq bagues au lieu de quatre. Le tableau des bagues de couleur est sur la [planche à imprimer](/img/couleurs-resistances.svg).

**Condensateurs céramiques 100 nF** (C3, C4, C6 à C10, C13) : petits disques, aucun sens. Ils sont tolérants : 47 nF–1 µF pour C3 et C4, 100–470 nF pour C6 à C10 et C13 [estimé]. Ils sont souvent marqués « 104 ». [à vérifier sur les pièces réelles]

**Condensateurs électrolytiques** : ils ont un sens. Voir la section 5.

[PHOTO à prendre par Oliv : une résistance de chaque valeur posée côte à côte, un condensateur céramique marqué « 104 »]

:::olu loupe
Une résistance, trois bagues de valeur, une bague dorée. Si tu hésites, le multimètre tranche.
:::

[IMAGE étape 4 : résistances et leurs bagues]

## 5. Les pièces qui ont un sens

[RELIRE POLARITÉ — OPUS] Toute cette section. Les repères de la carte viennent des empreintes du dépôt ; les marques des pièces sont les conventions habituelles. Rien n'est encore vérifié sur les pièces et la carte réelles : chaque ligne marquée [à vérifier] attend une photo d'Oliv.

Une pièce « polarisée » ne marche pas à l'envers, et elle peut être abîmée. Pour chaque pièce de cette section, fais trois gestes avant de souder : ☐ repérer la marque sur la carte, ☐ repérer la marque sur la pièce, ☐ enfiler la pièce pour que les deux marques soient du même côté.

:::olu vigilant
Consigne : avant chaque soudure d'une pièce de cette section, contrôle le sens. Une fois soudée, elle est difficile à retirer.
:::

### 5.1 Les diodes

Une diode laisse passer le courant dans un seul sens. Une bague (une barre) sur le corps marque la **cathode**, notée **K**. La carte porte aussi la lettre K du côté de la cathode. [à vérifier sur la carte réelle] Exception : D9, posée debout, n'a pas de lettre K sur la carte. Elle a un cercle autour du trou de la cathode (le corps se pose dessus, bague en bas) et la lettre A à côté du trou de l'anode. [RELIRE POLARITÉ — corrigé par relecture, à contrôler sur la carte]

| Réf. | Pièce | Profils | Cathode (K) reliée à | Photo |
|---|---|---|---|---|
| D5 | 1N5822 (grosse, bague claire) | les quatre | VIN_5V, c'est-à-dire la broche 5 V du DevKit. L'anode va au +5V de la carte. | [PHOTO D5 sur la carte] [PHOTO 1N5822] |
| D12 | TVS 1.5KE6.8A (grosse) | les quatre | le rail +5V | [PHOTO D12 sur la carte] [PHOTO 1.5KE6.8A] |
| D11 | BAT85 (petite, en verre) | msp1, n3pp, ffp5cs 12 V | voir la lettre K de la carte [à vérifier] | [PHOTO D11 sur la carte] [PHOTO BAT85] |
| D8 | TVS 1.5KE18A (grosse) | ffp5cs 12 V seulement | voir la lettre K de la carte [à vérifier] | [PHOTO D8 sur la carte] [PHOTO 1.5KE18A] |
| D9 | zener 1N4744A, posée debout | ffp5cs 12 V seulement | la source de Q11 (l'anode va à la grille) | [PHOTO D9 sur la carte] [PHOTO 1N4744A] |

D11 a deux empreintes sur la carte : une pour une diode traversante (BAT85) et une pour une diode CMS. Tu poses seulement la diode traversante. Les deux petites pastilles CMS restent vides.

D9 se pose debout : une patte reste droite, l'autre se plie sur le corps. Le détail est dans le guide du profil ffp5cs 12 V. [à vérifier]

### 5.2 Les condensateurs électrolytiques

Un électrolytique a un **+** et un **−**. Une bande claire avec le signe − marque la patte négative sur le corps. La patte positive est la plus longue sur une pièce neuve. Sur la carte, la pastille carrée est le plus. [à vérifier sur la carte réelle]

La **tension** inscrite sur le corps compte aussi : ne remplace pas un 16 V par un 10 V, ni un 25 V par un 16 V.

| Réf. | Valeur | Profils | Rôle en une phrase | Photo |
|---|---|---|---|---|
| C1 | 1000 µF / 16 V (tolérant : 470–1000 µF [estimé]) | les quatre | réservoir du rail 5 V | [PHOTO C1 sur la carte] |
| C2 | 470 µF / 16 V (tolérant : 220–680 µF [estimé]) ; sur msp1 : 100 µF / 16 V (précis : 100 µF, ne pas augmenter [simulé]), validé par Oliv le 07/12/2026 | msp1, ffp5cs | réservoir des servos | [PHOTO C2 sur la carte] |
| C5 | 470 µF / 25 V (tolérant : 220–1000 µF, ≥ 25 V obligatoire [estimé]) | ffp5cs 12 V seulement | réservoir du bus 12 V | [PHOTO C5 sur la carte] |
| C11 | 10 µF / 25 V (tolérant : 10–100 µF [estimé]) | les quatre | entrée du régulateur 3,3 V (U1) | [PHOTO C11 sur la carte] |
| C12 | 100 µF / 16 V (tolérant : 22–470 µF, ≥ 10 µF imposé [estimé]) | les quatre | sortie du régulateur 3,3 V (U1) | [PHOTO C12 sur la carte] |
| C14 | 220 µF / 16 V (tolérant : 100–470 µF [estimé]) | les quatre | tient le DevKit pendant les creux du rail 5 V [simulé] | [PHOTO C14 sur la carte] |

[PHOTO à prendre par Oliv : un électrolytique avec sa bande − et ses pattes de longueurs différentes]

### 5.3 Les pièces à trois pattes

Quatre pièces différentes ont trois pattes. Deux boîtiers se ressemblent beaucoup.

| Réf. | Pièce | Boitier | Ordre des pattes sur la carte | Profils |
|---|---|---|---|---|
| Q8 | BC337-40 (transistor) | petit, demi-cylindre | C – B – E, sérigraphié sur la carte | les quatre |
| Q7, Q12 | IRF4905 (MOSFET) | gros, en T avec une languette métal | G – D – S (pattes 1, 2, 3) | les quatre |
| Q11 | IRF4905 (MOSFET) | idem | G – D – S | ffp5cs 12 V seulement |
| U1 | LD1117V33 (régulateur 3,3 V) | **même forme que l'IRF4905** | **1 = GND, 2 = OUT, 3 = IN**. Ce n'est pas un 78xx. La languette est reliée à OUT. | les quatre |

**Attention.** Q7, Q11, Q12 et U1 se ressemblent. Lis le texte imprimé sur chaque pièce avant de la poser : « IRF4905 » pour les trois MOSFET, « LD1117 » pour U1. La référence de la carte (Q7, Q12, Q11, U1) est écrite en blanc à côté de chaque emplacement. Une erreur d'échange est possible et se voit mal une fois soudée.

Les pièces se posent debout, comme l'empreinte l'indique, sans plier les pattes. Le sens vient de la face plate du boîtier et du dessin de la languette sur la carte. [à vérifier sur la carte réelle]

- ☐ J'ai lu le texte imprimé sur la pièce.
- ☐ J'ai comparé avec la référence de la carte.
- ☐ J'ai orienté la face plate comme le dessin de la carte.

[PHOTO à prendre par Oliv : Q8 sur la carte, face plate visible ; un IRF4905 et un LD1117 côte à côte avec leur texte lisible ; la languette de chaque TO-220 sur la carte]

### 5.4 La LED de présence 5 V (LED5)

Posée sur ffp5cs seulement (avec R13, 1 kΩ). Une LED a un **+** (anode, patte longue) et un **−** (cathode, côté plat du bord) [à vérifier sur la pièce reçue]. [à vérifier : quel côté de la carte correspond à la cathode]

[PHOTO LED5 sur la carte] [PHOTO d'une LED neuve, patte longue et côté plat]

[IMAGE étape 5 : vue de la carte avec les repères D5, D12, D11, C1 à C14, Q7, Q8, Q12, U1, LED5]

## 6. Cavaliers, borniers et supports

**Les cavaliers (JP1 à JP22).** Un cavalier est un petit capuchon noir qui relie deux broches voisines d'une barrette. On soude la barrette sur la carte ; le capuchon se pose à la fin, selon le tableau de ton profil. Une barrette soudée sans capuchon reste normale : « sans cavalier » est une position comme une autre. Les barrettes de trois broches (JP1, JP5 à JP12) ont trois positions : 1-2, 2-3, ou sans cavalier.

- ☐ Je soude une seule broche de la barrette.
- ☐ Je vérifie que la barrette est droite et bien plaquée. Sinon, je rechauffe cette broche et je redresse.
- ☐ Je soude les autres broches.

**Les borniers à vis (5,08 mm).** Le trou de chaque fil est tourné vers le bord de la carte indiqué par la sérigraphie. [à vérifier sur la carte réelle] Les borniers se soudent comme les autres pièces. Les fils souples reçoivent un embout serti avant d'être visés : un fil nu s'effiloche. Visse sans forcer. [RELIRE OLIV]

- ☐ Le trou des fils est tourné vers le bord.
- ☐ Le bornier est bien plaqué sur la carte.
- ☐ Je soude les broches des deux extrémités, puis les autres.

**Les supports du DevKit** (A1) : deux barrettes femelles de 19 broches, qui se soudent en dernier. Le DevKit s'enfiche dedans, il n'est jamais soudé. La rangée de droite existe en deux positions sur la carte, selon la largeur du module (25,4 mm ou 22,86 mm entre les rangées). Le guide de ton profil te dit laquelle utiliser : pour le DevKit d'Oliv, c'est 25,4 mm [mesuré par Oliv, 07/12/2026]. Un DevKit d'un autre modèle se mesure d'abord. [RELIRE — corrigé par relecture]

:::olu travail
Une barrette est bien soudée quand elle est droite. Soude une broche, regarde, puis fais les autres.
:::

[IMAGE étape 6 : barrette JP, bornier et supports du DevKit sur la carte]

## 7. Contrôles avant mise sous tension

**Ces contrôles ne se sautent pas.** Tant que tous ne sont pas cochés, la carte n'est reliée à aucune source et le DevKit n'est pas enfiché. [RELIRE POLARITÉ — OPUS] pour C2, C3, C4 et C7.

**Dans quel ordre.** C1 à C7 se font carte débranchée, sans DevKit : ils sont tous cochés avant la première mise sous tension. C8 et C9 se font ensuite, carte branchée, sous la surveillance d'un adulte : ce sont les deux seuls contrôles faits carte branchée (C8 sans DevKit, C9 avec le DevKit), dans les conditions décrites plus bas.

:::olu grave
Consigne : on ne branche pas la carte tant que les contrôles C1 à C9 ne sont pas cochés. Pas d'exception. Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte.
:::

### Hors tension, sans DevKit

**C1. Soudures.** ☐ Je regarde chaque soudure à la loupe. ☐ Aucun pont d'étain entre deux pastilles voisines. ☐ Aucune pièce ne bouge.

**C2. Sens des diodes.** ☐ D5 : bague côté K de la carte. ☐ D12 : bague côté K. ☐ D11 : bague côté K (profils qui la posent). ☐ D8, D9 : sens vérifié (ffp5cs 12 V seulement). Au multimètre en position « diode », une diode saine affiche une valeur dans un sens et rien dans l'autre. [à vérifier : valeurs attendues à relever sur la première carte]

**C3. Sens des électrolytiques.** ☐ Pour chaque condensateur (C1, C2, C5, C11, C12, C14 selon le profil), la bande − est du côté opposé à la pastille carrée. [à vérifier sur la carte réelle]

**C4. Pièces à trois pattes.** ☐ Q7, Q11, Q12 portent « IRF4905 ». ☐ U1 porte « LD1117 ». ☐ Q8 porte « BC337 ».

**C5. Cavaliers.** ☐ Chaque cavalier est dans la position du tableau de ton profil. ☐ JP22 : voir le guide de ton profil.

**C6. Pas de court-circuit.** Multimètre en position bip ou en ohms, carte non alimentée. ☐ Entre TP2 (+5V) et TP1 (GND) : pas de bip continu. ☐ Entre TP3 (+3V3_SW) et TP1 : pas de bip continu. Les valeurs en ohms à attendre sont à relever sur la première carte [à vérifier].

### La source

**C7. Polarité et tension.** ☐ La source est une alimentation 5 V. **Jamais un bloc 12 V** : sa prise est la même, et il détruirait la carte. La carte porte « PAS DE 12V » près du jack. ☐ Le centre de la fiche est le +. ☐ Avec le multimètre, la source mesurée seule, hors de la carte, donne la tension demandée par le guide de ton profil (5,2 V pour msp1 et ffp5cs 12 V). Mesure-la avant de la brancher.

### Première mise sous tension

**C8. Sans DevKit.** Seulement quand C1 à C7 sont tous cochés, sous la surveillance d'un adulte. ☐ J'ai fermé la liste « À reprendre » des pièces d'alimentation (section 8). ☐ Je branche la source. ☐ TP2 (+5V) mesure un peu moins que la source (la chute dans Q12 est de quelques dixièmes de volt au plus [simulé]). ☐ TP3 (+3V3_SW) : 3,30 V si JP1 est fermé (ffp5cs) [à vérifier : non simulé pour ffp5cs], 0 V si JP1 est parké en 2-3 (msp1, n3pp) [simulé]. [RELIRE — corrigé par relecture] ☐ Rien ne chauffe, aucune odeur. ☐ Je coupe la source.

**C9. Avec le DevKit.** Après C8, toujours sous la surveillance d'un adulte. ☐ Source coupée, j'enfiche le DevKit sur ses supports, ses broches dans les bons trous. ☐ Je rebranche la source. ☐ TP2 ≈ 5,1 V et TP4 (3V3 du DevKit) ≈ 3,30 V [simulé, source 5,2 V, JP22 ôté]. ☐ Rien ne chauffe.

**Règle USB.** Le câble USB du DevKit ne se branche pas en même temps que la source quand JP22 est posé. [simulé] Dans ce cas, les deux sources se retrouvent reliées à travers la seule diode du DevKit. Quand JP22 est ôté et la source à 5,2 V, l'USB est permis en même temps. Le guide de ton profil dit lequel des deux cas s'applique.

[PHOTO à prendre par Oliv : points de test TP1 à TP4 sur la carte avec le multimètre]

[IMAGE étape 7 : points de test TP1 à TP4 et JP22]

## 8. Pièces d'alimentation et page « À reprendre »

**Règle.** Si une pièce d'alimentation est dans la liste « À reprendre », **la mise sous tension est interdite**. Pas de source branchée, pas de DevKit enfiché, pas d'USB. [RELIRE OLIV] La liste ci-dessous est une proposition à valider.

| Pièces d'alimentation | Profils |
|---|---|
| J1 ou J2 (entrée 5 V), Q12, R57, D12, C1 | les quatre |
| D5, C14, l'embase JP22 | les quatre |
| Q7, Q8, R34, R35, R48, JP1 | les quatre |
| U1, C11, C12 | les quatre |
| TP1 à TP4 (points de test) | les quatre |
| J26, Q11, D8, D9, R40, C5, J36, J37 | ffp5cs 12 V seulement |

Les autres pièces (capteurs, borniers de signaux, résistances de pont) peuvent attendre : la carte reste sûre sans elles.

**Modèle de la page « À reprendre »** (recopiée en fin de chaque guide de profil) :

| Pièce (réf.) | Valeur | Page de l'étape | Touche à l'alimentation ? | Reçue et posée |
|---|---|---|---|---|
|  |  |  | ☐ oui ☐ non | ☐ |
|  |  |  | ☐ oui ☐ non | ☐ |
|  |  |  | ☐ oui ☐ non | ☐ |

- ☐ Une ligne « oui » reste non cochée dans la dernière colonne : je ne branche pas.
- ☐ Toutes les lignes « oui » sont cochées : je passe aux contrôles de la section 7.

:::olu content
Une pièce manque ? Note-la ici, continue avec les autres. Tout ce qui reste à poser tient sur cette page.
:::

[IMAGE étape 8 : page « À reprendre » remplie en exemple]
