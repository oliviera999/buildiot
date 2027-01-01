> **Rapport figé (09/12/2026).** Rapport de la relecture des marques de polarité (PR n° 4). Il n'est plus tenu à
> jour : il décrit l'état de ce jour-là. Ce qui restait ouvert est repris dans [`ETAT.md`](../../ETAT.md) (mise
> à jour du 01/01/2027). Le site d'aujourd'hui est décrit dans [`docs/architecture.md`](../architecture.md), la
> suite de l'histoire dans [`CHANGELOG.md`](../../CHANGELOG.md). Ce que la vérification du 01/01/2027 contre le
> dépôt de la carte a établi depuis (D9, entre autres) est dans [`audit-2026-12.md`](audit-2026-12.md).

# Chantier P — Relecture des marques de polarité et ordre C8 / C9

_Session du 09/12/2026. Branche `claude/relecture-polarite`, partie du socle `be420be`._

Je suis le relecteur distinct prévu par le cahier des charges : je n'ai écrit aucun de ces textes.
J'ai comparé chaque marque `[RELIRE POLARITÉ — OPUS]` des cinq guides à trois sources :

- les données de la carte : `source/n3u/<profil>/etapes.json` (`polarise`, `orientation`, `nets_pastilles`) ;
- les empreintes du générateur : `n3_firmwires/hardware/n3-universal/generator/footprints/*.kicad_mod` ;
- **la carte elle-même**, telle qu'elle part en fabrication : `hardware/n3-universal/kicad/n3-universal.kicad_pcb`
  (rev 0.3.0), lu pièce par pièce : position, rotation, net de chaque pastille, textes de la sérigraphie.

`n3_firmwires` est lu en lecture seule, au commit `cd64d8a`, celui des données importées dans `source/n3u/`.

## Résumé chiffré

| | Nombre |
|---|---|
| Marques `[RELIRE POLARITÉ — OPUS]` relues | **35** (commun 2, msp1 7, n3pp 8, ffp5cs 230 V 9, ffp5cs 12 V 9) |
| **Concorde** | **30** |
| **Corrigé** (erreur avérée, note ajoutée) | **3**, toutes sur **D9** (pièce posée sur ffp5cs 12 V seulement) |
| **À vérifier sur la carte** | **2** (jack J2 de n3pp et de ffp5cs 230 V) |
| Marques retirées | **0** |
| Notes `[RELIRE POLARITÉ — corrigé par relecture, à contrôler sur la carte]` ajoutées | 3 (commun 1, ffp5cs 12 V 2) |
| Repères qui dépendent du fournisseur passés en `[à vérifier sur la pièce reçue]` | 2 (LED du guide commun, verre de D9) |

La mention de la ligne 22 du guide commun (« [RELIRE OLIV] et [RELIRE POLARITÉ — OPUS] sont des
marques de relecture… ») explique les marques ; ce n'est pas une marque à relire.

Décompte affiché par `npm run verifier` (toutes marques RELIRE confondues) : il ne baisse nulle part.

| Guide | Avant | Après |
|---|---|---|
| commun | 10 | 11 |
| msp1 | 21 | 21 |
| n3pp | 21 | 21 |
| ffp5cs 230 V | 24 | 24 |
| ffp5cs 12 V | 25 | 27 |

## La seule erreur trouvée : D9 n'a pas de « K » sur la carte

Le guide ffp5cs 12 V demandait : « J'ai repéré la marque K de D9 sur la carte » puis « Je l'ai enfilée,
bague et K du même côté ». Le guide commun disait : « La carte porte aussi la lettre K du côté de la cathode ».

**Ce que dit la carte.** D9 utilise l'empreinte `D_DO-41_SOD81_P5.08mm_Vertical_AnodeUp` (diode debout,
anode en haut). Sa sérigraphie porte **un cercle autour de la pastille 1** (cathode, net `VBAT12_PROT`,
c'est-à-dire la source de Q11) et **la lettre « A » à côté de la pastille 2** (anode, net `QP_G`, la grille
de Q11). Il n'y a **aucun « K »** pour D9, ni dans l'empreinte, ni dans le fichier de la carte. Les autres
diodes (D5, D8, D12 en DO-201AD, D11 double empreinte) portent bien un « K ».

Le reste du texte sur D9 est juste : cathode côté source de Q11, anode côté grille, « debout, anode en
haut ». Pour une diode debout « anode en haut », le corps se pose sur la pastille entourée du cercle :
la bague (cathode) est en bas, contre la carte ; la patte de l'anode remonte et redescend dans le trou « A ».

**Correction faite** (les marques restent, la note est ajoutée à côté) :

- commun §5.1 : ajout de « Exception : D9, posée debout, n'a pas de lettre K sur la carte. Elle a un cercle
  autour du trou de la cathode (le corps se pose dessus, bague en bas) et la lettre A à côté du trou de
  l'anode. »
- ffp5cs 12 V, « Les cinq diodes » : ajout de « Pour D9, la carte ne porte pas de K : un cercle marque le
  trou de la cathode et la lettre A celui de l'anode. »
- ffp5cs 12 V, D9 : note ajoutée sur la ligne « Rôle » ; deux cases réécrites :
  - avant : « J'ai repéré la marque K de D9 sur la carte. » → après : « J'ai repéré sur la carte le cercle
    de D9 (trou de la cathode) et la lettre A (trou de l'anode) : D9 n'a pas de lettre K. »
  - avant : « Je l'ai enfilée, bague et K du même côté. » → après : « Je l'ai enfilée debout : le corps sur
    le cercle, bague en bas contre la carte, la patte du haut (anode) dans le trou marqué A. »

**Erreur en amont, hors de mon périmètre.** `source/n3u/ffp5cs-12v/etapes.json` (copie intacte de
`n3_firmwires`) dit pour D9 : « bague (cathode) côté pastille 1 (carrée à coins arrondis) ; repère K
sérigraphié ». La première moitié est juste, « repère K sérigraphié » est faux. Ce texte s'affiche dans le
mode Souder comme rappel du sens (`pieces[ref].sens`). À corriger dans le générateur de `n3_firmwires`
(export `guide-soudure`), puis réimport outillé par le chantier X. Je n'ai touché ni `source/n3u` ni
`n3_firmwires`.

## Cas qui demandent un contrôle physique par Oliv

1. **D9 (ffp5cs 12 V)** — sur la première carte reçue : vérifier le cercle et le « A », l'absence de « K »,
   puis poser D9 corps sur le cercle, bague en bas. Vérifier aussi si la 1N4744A achetée est en verre ou en
   plastique noir (les deux existent en DO-41).
2. **Jack J2 (n3pp, ffp5cs 230 V)** — la carte est conforme au texte : ouverture vers le bord gauche (le
   corps dépasse du bord gauche de la carte), pastille 1 = broche centrale = `VIN_RAW` (le +),
   sérigraphie « JACK 5V C+ » et « PAS DE 12V » à côté. Ce qui reste à voir sur la pièce reçue : que la
   broche centrale du jack acheté arrive bien dans le trou carré (pastille 1). Au multimètre, en continuité,
   avant de souder.
3. **LED5 (ffp5cs)** — le guide garde « [à vérifier : quel côté de la carte correspond à la cathode] ».
   **Réponse de l'empreinte**, à confirmer d'un coup d'œil : la cathode est la **pastille carrée**
   (pastille 1, net GND), du côté où le cercle dessiné autour de la LED a un **bord plat**. Si la carte le
   confirme, Oliv peut remplacer la mention par cette phrase.
4. **Q8 (BC337-40)** — la carte porte « C B E » sous les trois trous (de gauche à droite) et le dessin du
   boîtier a son côté plat du côté des lettres. Le BC337 se lit habituellement C, B, E, face plate vers soi,
   pattes en bas : à confirmer sur la fiche du lot acheté.
5. **Électrolytiques** — conforme partout : pastille 1 = + (« + » sérigraphié), demi-cercle hachuré du côté
   −. Nuance : pour C11 et C12, la pastille + est « carrée à coins arrondis ». Un élève peut hésiter :
   le « + » imprimé et la partie hachurée tranchent.
6. **TO-220 (Q7, Q11, Q12, U1)** — conforme : les quatre sont posés sans rotation ; lettres G D S (GND
   OUT IN pour U1) sous les trous, languette du côté du double trait, vers le haut de la carte. Le guide
   garde « [à vérifier sur la carte réelle] » sur « J'ai reposé la languette comme le dessin de la carte » ;
   la carte peut le lever.

## Tableau : une ligne par marque

Les numéros de ligne sont ceux des guides après relecture.

| guide | section | réf | ce que dit le guide | ce que disent les données / l'empreinte | verdict |
|---|---|---|---|---|---|
| commun | §5 (l. 118, toute la section) | §5.1 D5 | K reliée à VIN_5V (broche 5 V du DevKit), anode au +5V ; bague = K, « K » sur la carte | D5 pastille 1 (K, carrée) = VIN_5V, pastille 2 = +5V ; « K » sérigraphié près de la pastille 1, bande dessinée côté K | concorde |
| commun | §5 | §5.1 D12 | K au rail +5V | pastille 1 (K) = +5V, pastille 2 = GND ; « K » sérigraphié | concorde |
| commun | §5 | §5.1 D11 | voir la lettre K ; traversante seulement, pastilles CMS vides ; msp1, n3pp, ffp5cs 12 V | K = +3V3, A = ADC_VBAT ; « K » à côté du trou traversant de la cathode ; non posée sur ffp5cs 230 V | concorde |
| commun | §5 | §5.1 D8 | voir la lettre K ; 12 V seulement | K = VBAT12_PROT, A = GND ; « K » sérigraphié ; non posée hors 12 V | concorde |
| commun | §5 | §5.1 D9 | K à la source de Q11, anode à la grille, posée debout ; « la carte porte aussi la lettre K » | K = VBAT12_PROT (source de Q11), A = QP_G (grille) ; empreinte debout « AnodeUp » : **cercle + « A », pas de « K »** | **corrigé** |
| commun | §5 | §5.2 C1 à C14 | bande − = patte négative ; patte longue = + ; pastille carrée = + ; tensions | pastille 1 = + (carrée, « + » sérigraphié ; coins arrondis pour C11, C12), pastille 2 = − ; nets + : +5V, LDO_IN, VBAT12_PROT, +3V3_SW, VIN_5V ; − : GND ; valeurs et profils conformes | concorde |
| commun | §5 | §5.3 Q8 | C – B – E sérigraphié | pastilles 1-2-3 = C (GATE_G), B (GATE_B), E (GND) ; « C », « B », « E » sérigraphiés ; côté plat du dessin vers les lettres | concorde |
| commun | §5 | §5.3 Q7, Q11, Q12 | G – D – S (1, 2, 3) | G, D, S sérigraphiés ; Q7 : D = LDO_IN, S = +5V ; Q11 : D = VBAT12_IN, S = VBAT12_PROT ; Q12 : D = VIN_RAW, S = +5V (sens correct pour un P-MOSFET anti-inversion) | concorde |
| commun | §5 | §5.3 U1 | 1 = GND, 2 = OUT, 3 = IN ; languette = OUT ; même boîtier que l'IRF4905 | GND, OUT, IN sérigraphiés ; nets GND, +3V3_SW, LDO_IN ; TO-220 debout | concorde |
| commun | §5 | §5.4 LED5 | patte longue = +, côté plat = − ; ffp5cs seulement, avec R13 | pastille 1 (carrée) = cathode = GND, pastille 2 = PWR_LED (R13 vers +5V) ; bord plat du dessin côté pastille 1 ; non posée sur msp1, n3pp | concorde |
| commun | §7 (l. 212) | C2, C3, C4, C7 | C2 : D5, D12, D11 côté K, D8 et D9 « sens vérifié » ; C3 : bande − opposée à la pastille carrée ; C4 : textes IRF4905, LD1117, BC337 ; C7 : jamais 12 V, « PAS DE 12V » près du jack, centre + | « PAS DE 12V » et « JACK 5V C+ » sérigraphiés près de J2 ; J2 broche centrale = VIN_RAW ; le reste comme ci-dessus (D9 n'est pas dit « côté K » ici) | concorde |
| ffp5cs 12 V | Ouverture, sécurité (l. 70) | Q11 | Q11 protège si la batterie est à l'envers, ne remplace pas le contrôle | Q11 P-MOSFET : D = VBAT12_IN (J26-1), S = VBAT12_PROT, G = QP_G ; à l'envers, la diode interne est bloquée et VGS = 0 : rien ne passe vers le bus protégé. Aucun chiffre simulé (le guide le dit déjà) | concorde |
| ffp5cs 12 V | Étape 1, les cinq diodes (l. 127) | D5, D8, D9, D11, D12 | trois gestes : marque K de la carte, bague, même côté | K sérigraphié pour D5, D8, D11, D12 ; **pas de K pour D9** (cercle + « A ») | **corrigé** |
| ffp5cs 12 V | Étape 1, D9 (l. 178) | D9 | K côté source de Q11, anode côté grille, debout anode en haut ; cases « marque K de D9 » | nets conformes ; empreinte debout : cercle sur la pastille de la cathode, « A » côté anode, aucun K | **corrigé** |
| ffp5cs 12 V | Étape 4 (l. 302) | Q8 | C, B, E sérigraphié (pattes 1, 2, 3) ; face plate comme le dessin | comme commun §5.3 | concorde |
| ffp5cs 12 V | Étape 4 (l. 321) | LED5 | patte longue +, côté plat − ; côté cathode de la carte « à vérifier » | cathode = pastille carrée, bord plat du dessin (voir cas 3 ci-dessus) | concorde |
| ffp5cs 12 V | Étape 6 (l. 395, toute l'étape) | Q7, Q11, Q12, U1 | G D S ; Q11 D = entrée, S = sortie ; U1 GND OUT IN | comme commun §5.3 ; Q11 D = VBAT12_IN (entrée), S = VBAT12_PROT (sortie) | concorde |
| ffp5cs 12 V | Étape 7 (l. 431, toute l'étape) | C1, C2, C5, C11, C12, C14 | bande − opposée à la pastille carrée ; C5 en 25 V ; entraxes 3,5 mm (C2, C14) et 5 mm (C1, C5) | comme commun §5.2 ; empreintes CP_Radial_D8.0mm_P3.50mm (C2, C14) et D10.0mm_P5.00mm (C1, C5) | concorde |
| ffp5cs 12 V | Étape 8 (l. 509) | JP1, JP12, JP22 | JP1 fermé 1-2 ; JP12 1-2 (18 k) ; JP22 sans cavalier | JP1 : 1 = +5V, 2 = LDO_IN (1-2 court-circuite Q7), 3 non relié ; JP12 : 1-2 met R39 (18 k) sous R38 (100 k), rapport 118/18 ; JP22 : +5V – VIN_5V (court-circuite D5) ; dos de carte « JP20 + JP12 1-2 (12V) » | concorde |
| ffp5cs 12 V | Contrôles (l. 528) | C2, C3, C4, C5, C7 | cinq diodes, D9 debout ; six électrolytiques ; textes ; cavaliers ; batterie et buck | listes conformes aux pièces posées (`non_poses`) et aux cavaliers ci-dessus | concorde |
| ffp5cs 230 V | Ouverture, sécurité (l. 78) | — | le bloc ne se branche qu'après les contrôles | aucune donnée de polarité en jeu ; précision d'ordre C8 / C9 ajoutée (mission 2) | concorde |
| ffp5cs 230 V | Étape 1, les deux diodes (l. 129) | D5, D12 | trois gestes, K de la carte ; D11 non posée | K sérigraphié pour D5 et D12 ; D11 dans `non_poses` | concorde |
| ffp5cs 230 V | Étape 4 (l. 257) | Q8 | C, B, E sérigraphié | comme commun §5.3 | concorde |
| ffp5cs 230 V | Étape 4 (l. 276) | LED5 | patte longue +, côté plat − ; côté cathode « à vérifier » | comme ffp5cs 12 V | concorde |
| ffp5cs 230 V | Étape 5 (l. 349) | J2 | ouverture vers le bord gauche ; centre = + | J2 à x = 48 mm, sans rotation : le corps s'étend jusqu'à x = 34,2 mm, au-delà du bord gauche (x = 40) ; pastille 1 (broche centrale) = VIN_RAW, pastilles 2 et 3 = GND ; « JACK 5V C+ » | **à vérifier sur la carte** (broche centrale de la pièce reçue) |
| ffp5cs 230 V | Étape 6 (l. 363) | Q7, Q12, U1 | G D S ; GND OUT IN | comme commun §5.3 | concorde |
| ffp5cs 230 V | Étape 7 (l. 398) | C1, C2, C11, C12, C14 | bande − opposée à la pastille carrée | comme commun §5.2 | concorde |
| ffp5cs 230 V | Étape 8 (l. 475) | JP1, JP22 | JP1 fermé 1-2 ; JP22 selon la mesure du bloc | JP1 et JP22 comme ffp5cs 12 V ; JP12 dans `non_poses` (normal qu'il manque) | concorde |
| ffp5cs 230 V | Contrôles (l. 492) | C2, C3, C4, C5, C7 | deux diodes ; cinq électrolytiques ; textes ; cavaliers ; bloc 5 V, centre + | conforme aux pièces posées et aux cavaliers | concorde |
| msp1 | Ouverture, sécurité (l. 54) | J1 | seule la sortie du boost à 5,2 V va sur J1 | J1-1 = VIN_RAW (« + » sérigraphié à côté), J1-2 = GND ; « 5V IN » ; J1 → Q12 → +5V | concorde |
| msp1 | Étape 1, les trois diodes (l. 108) | D5, D12, D11 | trois gestes, K de la carte | K sérigraphié pour les trois ; nets comme commun §5.1 | concorde |
| msp1 | Étape 4 (l. 250) | Q8 | C, B, E de gauche à droite sur la carte, pattes 1, 2, 3 | Q8 sans rotation : pastille 1 (C) à gauche, 3 (E) à droite ; lettres sous les trous | concorde |
| msp1 | Étape 6 (l. 323) | Q7, Q12, U1 | G D S ; GND OUT IN ; JP1 en 2-3 | comme commun §5.3 | concorde |
| msp1 | Étape 7 (l. 358) | C1, C2, C11, C12, C14 | bande − opposée à la pastille carrée ; C2 = 100 µF alors que la carte indique « 470u/16V » | comme commun §5.2 ; la valeur sérigraphiée de C2 est bien « 470u/16V » (le fichier de la carte n'a qu'un « 470u/16V ») | concorde |
| msp1 | Étape 8 (l. 438) | JP1, JP12, JP22 | JP1 parqué 2-3 ; JP12 2-3 (100 k) ; JP22 sans cavalier | JP1-3 non relié : 2-3 = Q7 en service ; JP12 2-3 met R58 (100 k) sous R38 (100 k) ; dos de carte « PROFIL msp : JP1 ote … JP12 2-3 (1S) » | concorde |
| msp1 | Contrôles (l. 454) | C2, C3, C4, C5, C7 | trois diodes ; cinq électrolytiques ; textes ; cavaliers ; boost 5,2 V | conforme aux pièces posées et aux cavaliers | concorde |
| n3pp | Ouverture, sécurité (l. 56) | JP22 | JP22 posé : jamais l'USB avec le chargeur, sinon deux sources reliées par la seule diode du DevKit | JP22 relie +5V à VIN_5V et court-circuite D5 : le chargeur arrive directement sur le 5 V du DevKit | concorde |
| n3pp | Étape 1, les trois diodes (l. 108) | D5, D12, D11 | trois gestes, K de la carte | comme msp1 | concorde |
| n3pp | Étape 4 (l. 249) | Q8 | C, B, E de gauche à droite | comme msp1 | concorde |
| n3pp | Étape 5 (l. 320) | J2 | ouverture vers le bord gauche ; centre = + | comme ffp5cs 230 V | **à vérifier sur la carte** (broche centrale de la pièce reçue) |
| n3pp | Étape 6 (l. 334) | Q7, Q12, U1 | G D S ; GND OUT IN | comme commun §5.3 | concorde |
| n3pp | Étape 7 (l. 369) | C1, C11, C12, C14 | bande − opposée à la pastille carrée ; C2 non posé | comme commun §5.2 ; C2 dans `non_poses` | concorde |
| n3pp | Étape 8 (l. 445) | JP1, JP12, JP22 | JP1 parqué 2-3 ; JP12 2-3 ; JP22 posé (1-2) | comme msp1 ; JP22 posé = D5 court-circuitée | concorde |
| n3pp | Contrôles (l. 461) | C2, C3, C4, C5, C7 | trois diodes ; quatre électrolytiques ; textes ; cavaliers ; chargeur 5,0 V, centre + | conforme aux pièces posées et aux cavaliers | concorde |

Les lignes « commun §5 » détaillent une seule marque (« Toute cette section ») : elle compte pour un
« corrigé » dans le résumé. Même chose pour « Toute cette étape ».

## Mission 2 : ordre des contrôles C8 et C9

C1 à C7 se font carte débranchée et sont tous cochés avant la première mise sous tension. C8 et C9 se font
ensuite, carte branchée, sous la surveillance d'un adulte. **Aucune phrase de sécurité n'a perdu un mot** :
chaque phrase d'origine est gardée telle quelle, la précision est ajoutée à la suite. Le format
`**Cn. Titre.** ☐ …` lu par `lib/modele.mjs` est intact (le texte ajouté à C8 et C9 tombe dans l'`intro`,
affichée par le mode Souder au-dessus des cases).

| Guide | Endroit | Avant | Après |
|---|---|---|---|
| commun | §7, nouveau paragraphe après « Ces contrôles ne se sautent pas… » | — | « **Dans quel ordre.** C1 à C7 se font carte débranchée, sans DevKit : ils sont tous cochés avant la première mise sous tension. C8 et C9 se font ensuite, carte branchée, sous la surveillance d'un adulte : ce sont les deux seuls contrôles faits carte branchée (C8 sans DevKit, C9 avec le DevKit), dans les conditions décrites plus bas. » |
| commun | §7, encadré d'Olu | « Consigne : on ne branche pas la carte tant que les contrôles C1 à C9 ne sont pas cochés. Pas d'exception. » | même phrase + « Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte. » |
| commun | C8 | « **C8. Sans DevKit.** ☐ J'ai fermé… » | « **C8. Sans DevKit.** Seulement quand C1 à C7 sont tous cochés, sous la surveillance d'un adulte. ☐ J'ai fermé… » |
| commun | C9 | « **C9. Avec le DevKit.** ☐ Source coupée… » | « **C9. Avec le DevKit.** Après C8, toujours sous la surveillance d'un adulte. ☐ Source coupée… » |
| msp1 | Ouverture, sécurité | « Le boost n'est branché sur J1 qu'après le réglage à 5,2 V et après les contrôles du guide commun. » | même phrase + « : C1 à C7 d'abord, carte débranchée ; puis le boost est branché pour C8 et C9, sous la surveillance d'un adulte. » |
| msp1 | Contrôles, encadré | « Consigne : la carte reste débranchée tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. » | même phrase + « Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte. » |
| n3pp | Ouverture, sécurité | « Le chargeur ne se branche qu'après les contrôles du Guide commun. » | même phrase + « : C1 à C7 d'abord, carte débranchée ; puis le chargeur est branché pour C8 et C9, sous la surveillance d'un adulte. » |
| n3pp | Contrôles, encadré | comme msp1 | même phrase + la même précision |
| ffp5cs 230 V | Ouverture, sécurité | « Le bloc ne se branche qu'après les contrôles du Guide commun. » | même phrase + « : C1 à C7 d'abord, carte débranchée ; puis le bloc est branché pour C8 et C9, sous la surveillance d'un adulte. » |
| ffp5cs 230 V | Contrôles, encadré | « Consigne : la carte reste débranchée tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Aucun module relais n'est branché pendant les contrôles. » | même texte + « Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée, sous la surveillance d'un adulte. » |
| ffp5cs 12 V | Ouverture, sécurité | « Le buck n'est relié à J37 qu'après le réglage à 5,2 V et après les contrôles du Guide commun. » | même phrase + « : C1 à C7 d'abord, carte débranchée ; puis le buck est relié pour C8 et C9, sous la surveillance d'un adulte. » |
| ffp5cs 12 V | Contrôles, encadré | « Consigne : la carte reste débranchée de la batterie tant que C1 à C9 ne sont pas cochés et que la page « À reprendre » ne contient aucune pièce qui touche à l'alimentation. Un adulte branche la batterie. » | même texte + « Dans l'ordre : C1 à C7 carte débranchée, puis C8 et C9 carte branchée par un adulte, sous sa surveillance. » |

Je n'ai pas touché aux phrases « Les contrôles C1 à C9 sont décrits… Fais-les dans l'ordre » (le mode
Souder les reconnaît par leur début), ni aux cases finales « C1 à C9 sont cochés dans le Guide commun »,
qui se cochent après C9 et restent justes.

Passages de sécurité retrouvés mot pour mot par `npm run verifier` : commun 16 → 18, msp1 18 → 19,
n3pp 19 → 20, ffp5cs 230 V 37 → 37, ffp5cs 12 V 30 → 31. Aucun ne manque.

## Vérifications

`npm ci`, `pip install -r requirements.txt`, `npm run build`, `npm run pdf`, `npm run verifier`
(0 erreur, 4 avertissements déjà présents sur le socle : rôles des fiches J2), `npm test` (10 tests verts).

Ajouts du chantier :

- `scripts/controles/relecture-polarite.mjs` : le nombre de marques `[RELIRE POLARITÉ…]` ne baisse sous le
  décompte d'après relecture dans aucun guide ; l'encadré des contrôles de chaque guide précise l'ordre ;
  C1 à C9 restent au format lu par `lib/modele.mjs` ; C8 rappelle C1 à C7 ; la note D9 est présente et la
  « marque K de D9 » ne revient pas.
- `tests/relecture-polarite.test.mjs` : dans chaque profil, le mode Souder affiche C1 à C9 dans l'ordre,
  C8 et C9 grisés tant que le verrou est fermé (C7 accessible), le rappel d'ordre dans C8, C9 et
  « Règles à connaître » ; les pages des guides montrent l'ordre et la note D9 sans aucune marque RELIRE.

## Fait / pas fait

- Fait : les 35 marques relues contre les données, les empreintes et le fichier de la carte ; trois
  corrections sur D9 ; ordre C8 / C9 précisé dans les cinq guides ; contrôle CI et test.
- Pas fait (exprès) : aucune marque retirée ; aucune mention « [à vérifier] » levée, même quand
  l'empreinte donne la réponse (LED5, languette des TO-220, côté K des diodes) : c'est à Oliv de trancher,
  carte en main (voir « Cas qui demandent un contrôle physique »).

## Points pour Oliv (hors polarité, vus en passant)

- Les quatre guides de profil écrivent « J'ai **reposé** la languette comme le dessin de la carte » :
  probablement « posé ». Pas corrigé, faute d'erreur de polarité.
- ffp5cs 230 V : l'ouverture dit « l'USB ne se branche jamais avec le bloc » tant que le bloc n'est pas
  mesuré ; la ligne C9 dit « USB en même temps : permis seulement si JP22 est sans cavalier ». Les deux ne
  se contredisent pas (« seulement si » n'est pas « toujours »), mais un élève peut lire C9 comme une
  permission. À trancher.
- ffp5cs 12 V, « Ordre de mise sous tension (proposé) » : il demande de « refaire C8 et C9 » après avoir
  relié le buck à J37. Il reste marqué `[RELIRE OLIV]`.

## Fichiers hors de mon périmètre à changer par l'orchestrateur

- `n3_firmwires` (générateur, export `guide-soudure`) : D9, retirer « repère K sérigraphié » de
  `orientation.marque` (remplacer par « cercle autour de la pastille 1 (cathode), lettre A côté anode ;
  corps debout sur le cercle, bague en bas »), puis réimport de `source/n3u` par le chantier X.
- `data/a-trancher.yml` (proposition) : ajouter un point « D9 : vérifier sur la carte reçue le cercle + A,
  sans K » pour qu'il s'affiche en bandeau jaune dans le mode Souder jusqu'à la vérification.
- `src/souder/profil.njk` (chantier H) : la phrase « Fais maintenant C8 (sans DevKit), puis C9 (avec le
  DevKit), dans l'ordre. » pourrait ajouter « sous la surveillance d'un adulte », comme les guides.
- `tests/souder.test.mjs` : un échec isolé vu en local (ffp5cs 12 V, « carte 7 », barre inchangée
  « 0/114 ») : c'est la course corrigée par l'orchestrateur dans le socle (`d1b1b0d`, attente des boutons),
  fusionnée dans cette branche. Mon test attend aussi le rendu des contrôles (5 s).

## Complément du 09/12/2026 : contradictions relevées par la relecture des fiches (chantier F)

L'orchestrateur m'a transmis les points 1, 2, 5, 6 et 10 de `docs/rapports/fiches.md` (branche
`claude/j2-fiches`). Je les ai tous vérifiés contre `generate.py`, `etapes.json` et
`simulation/SIMULATION.md` de `n3_firmwires` (lecture seule, commit `cd64d8a`). Les cinq sont des
erreurs avérées. Chaque correction porte la marque `[RELIRE — corrigé par relecture]` pour qu'Oliv
la retrouve.

| n° | Guide | Avant | Source | Après |
|---|---|---|---|---|
| 1 | commun §6 (A1) | « Le guide de ton profil te dit laquelle utiliser. [À CONFIRMER par Oliv avec le DevKit réel] » | les quatre guides de profil : 25,4 mm [mesuré par Oliv, 07/12/2026] | « … : pour le DevKit d'Oliv, c'est 25,4 mm [mesuré par Oliv, 07/12/2026]. Un DevKit d'un autre modèle se mesure d'abord. » (la position 22,86 mm reste citée) |
| 2a | ffp5cs 12 V, étape 1 | R38 et R58 : « Diviseur de la sonde du bus 12 V » | `generate.py` : R58 = « Bas du pont VBAT profil 1S (JP12 en 2-3) » ; JP12 en 1-2 → R39 (18 k) sous R38 ; R58 n'est reliée qu'à JP12-3 : hors circuit | R38 : haut du diviseur ; R58 : bas de pont du profil 1S, posée mais hors circuit ici (c'est R39 qui travaille) |
| 2b | ffp5cs 12 V, étape 6 | « aucun chiffre simulé n'est noté pour [Q11] dans le dépôt que j'ai lu. [à vérifier] » | SIMULATION.md §7 (rev 0.2, bus 12 V repris tel quel en rev 0.3) : inversion −12,8 V → courant inverse < 1 µA | « batterie branchée à l'envers (−12,8 V), le courant inverse reste sous 1 µA [simulé, rev 0.2] » ; « rien ne passe » de Q11 dans le tableau reçoit `[simulé]` |
| 5 | n3pp, ouverture | « Le jack J1 reste en secours. » | J1 = bornier (`TerminalBlock_bornier-2`), le jack est J2 | « Le bornier J1 reste en secours. » |
| 6 | commun C8 | « TP3 : 3,30 V si JP1 est fermé (ffp5cs), 0 V si JP1 est parké en 2-3 (msp1, n3pp) [simulé] » | SIMULATION.md §3 simule le rail commuté (msp, n3pp) ; pour ffp5cs : « aucun effet, le rail est permanent », sans chiffre ; les guides ffp5cs disent « non simulé » | « 3,30 V si JP1 est fermé (ffp5cs) [à vérifier : non simulé pour ffp5cs], 0 V … (msp1, n3pp) [simulé] » |
| 10a | msp1, étape 7 (C2) | « Avec 100 µF, 3,30 V ; avec 470 µF, entre 2,97 V et 3,10 V [simulé] » | SIMULATION.md §13.4 : 2,97 V = boost **5,1 V** ; 3,05-3,10 V = boost **5,2 V** (réglage de msp1) ; tous avec C14 et boost limité à 1 A | « Avec C14 posé et le boost réglé à 5,2 V (limité à 1 A), … 3,30 V avec 100 µF ; avec 470 µF, 3,05-3,10 V [simulé] » |
| 10b | msp1, étape 7 (C14) | « Sans lui, avec C2 à 470 µF et un boost 5,1 V, le 3,3 V tombe à 2,16 V pendant 2 ms [simulé] » | §13.4 : boost 5,1 V **limité à 1 A**, mini 2,16 V, **sous 3,0 V** pendant 2,0 ms | « … boost 5,1 V limité à 1 A, le 3,3 V descend jusqu'à 2,16 V et reste sous 3,0 V pendant 2 ms [simulé] » |

Aucun avertissement touché : les passages de sécurité retrouvés par `verifier` sont inchangés
(18, 19, 20, 37, 31). Marques RELIRE après ce complément : commun 13, msp1 23, n3pp 22,
ffp5cs 230 V 24, ffp5cs 12 V 29 (aucune baisse).

Restent des décisions d'Oliv, non tranchées ici : les points « Décisions à prendre » du rapport
fiches (JP1 ôté pour téléverser sur ffp5cs, P6KE18A pour D8, LED5 sur batterie, chauffage sur
batterie, vocabulaire des MOSFET).
