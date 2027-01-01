# Fiches pièces

Une fiche par pièce posée, **par référence et par profil** (R12 de msp1 et R12 de n3pp sont deux
fiches). Chaque fiche a deux niveaux :

1. `generique` : un texte court pour un élève de lycée (ce qu'est la pièce, à quoi elle sert ici,
   si elle a un sens) ;
2. `plus_loin` : « Pour aller plus loin », le rôle de **cette** pièce dans **cette** carte : à quoi
   elle est reliée, ce qui arriverait sans elle, pourquoi cette valeur.

La valeur, l'empreinte, le brochage (`nets_pastilles`), le sens et l'étape ne sont **pas** recopiés
ici : la page de la fiche les lit dans `source/n3u/<profil>/etapes.json` (via `lib/modele.mjs`).
La valeur d'une résistance ou d'un condensateur s'affiche en clair (« 4,7 kΩ », « 1000 µF / 16 V »
pour « 4.7k », « 1000u/16V » : `valeurLisible` de `lib/tolerances.mjs`), la même écriture dans la
fiche, le mode Souder, l'Explorer et la page Composants. Les autres pièces gardent le libellé des
données. Le champ `remarque` des données (note de travail du générateur) n'est pas affiché.

## Ce que la page ajoute toute seule

Rien de tout cela ne s'écrit dans les fiches :

- **Tolérance** (résistances et condensateurs) : l'encadré « Valeur précise » ou « Valeur tolérante »
  et le texte entre parenthèses du titre viennent des champs `classe`, `plage`, `plage_condition` et
  `plage_tag` des données de la carte, mis en forme par `lib/tolerances.mjs`. Les bagues de couleur
  viennent du champ `bagues` (4 bagues) et, pour une valeur à 1 %, d'un calcul (5 bagues).
- **Alternatives** (bloc dépliable) :
  - résistances et condensateurs : calculées à partir de la plage. Ce sont les valeurs courantes de
    la plage (série E12 pour les résistances, E6 pour les condensateurs), de la plus proche à la plus
    éloignée de la valeur posée, cinq au plus : *bonne* (voisine), *correcte* (dans la plage, plus
    loin), *limite* (au bord de la plage). Une valeur précise n'a pas d'alternative. Elles portent
    l'étiquette de preuve de la plage ;
  - autres pièces (diodes, transistors, régulateur, LED, connecteurs, DevKit) : écrites dans
    `data/alternatives.yml` (forme décrite en tête de ce fichier), avec leur étiquette : `[estimé]`
    pour un repli écrit dans le dépôt de la carte (la source est alors citée), `[à vérifier]` pour
    une connaissance générale (aucune source citée).
- **Étiquettes de preuve** : `[estimé]`, `[simulé]`, `[calculé]`, `[mesuré]` deviennent une pastille,
  `[à vérifier …]` est surligné, dans les textes des fiches comme dans la tolérance et les
  alternatives.
- **Liens de glossaire** : les mots définis dans `data/glossaire/` sont liés automatiquement à leur
  définition dans les textes des fiches (pas dans les titres ni dans les liens). Il n'y a rien à
  écrire ; pour qu'un mot soit lié, c'est dans le glossaire qu'on l'ajoute.
- **Avertissement d'alimentation** : voir la dernière règle d'écriture ci-dessous.

## Schéma

Un fichier par famille (`resistances.yml`, `condensateurs.yml`, `diodes-led.yml`,
`transistors-regulateurs.yml`, `connecteurs.yml`, `borniers-cavaliers.yml`, `divers.yml`). Le
rangement par famille sert à se repérer : `lib/fiches.mjs` lit tous les `*.yml` du dossier.

```yaml
R57:                                   # référence de la carte
  - profils: [msp1, n3pp, ffp5cs-230v, ffp5cs-12v]
    generique: |-
      Texte court (Markdown, une ou deux phrases à quelques lignes).
    plus_loin: |-
      **À quoi elle est reliée.** …

      **Sans elle.** …
    voir: [Q12, D12]                   # facultatif : renvois vers les fiches du même profil
    nominal: ['3 A']                   # facultatif : valeurs nominales de la fiche technique
```

- Une référence porte une **liste de variantes**. Chaque variante dit pour quels profils elle vaut
  (`profils`). Une pièce qui a le même rôle sur plusieurs profils partage une variante ; dès que le
  rôle change (cavalier posé ou non, source différente…), on écrit une variante de plus.
- Chaque couple (profil, référence) posé est couvert par **une et une seule** variante.
- Une pièce non posée sur un profil (`non_poses`) n'a pas de fiche sur ce profil : la page d'index
  du profil la liste comme « non posée ».
- `voir` ne renvoie qu'à des pièces posées sur **tous** les profils de la variante.
- `nominal` sert aux valeurs de la fiche technique de la pièce elle-même (tension d'une zener,
  courant d'une diode, tension de sortie d'un régulateur) : elles n'ont pas besoin d'étiquette.

## Règles d'écriture

- Rien d'inventé : les sources sont le guide du profil (`data/guides/`), les données de la carte
  (`source/n3u/`) et `n3_firmwires` (`hardware/n3-universal/` : `generator/generate.py`,
  `ALIMENTATION.md`, `simulation/SIMULATION.md`). Les connaissances générales sur un type de
  composant sont permises.
- **Tout chiffre propre à la carte porte son étiquette** dans la même phrase : `[mesuré]`,
  `[simulé]`, `[estimé]`, `[calculé]` ou `[à vérifier …]`. Ce qu'on ne peut pas établir s'écrit
  `[à vérifier]`.
- Pas de marque `[RELIRE …]` dans les fiches.
- **Résistances et condensateurs : précis ou tolérant.** Chaque fiche dit si la valeur est précise
  (elle ou un rapport fixe une mesure : on ne la change pas) ou tolérante (une plage de valeurs
  voisines fait le même travail). Les chiffres viennent des données de la carte (`classe`, `plage`,
  `plage_condition`, `plage_tag` de `source/n3u/<profil>/etapes.json`, eux-mêmes issus de
  `hardware/n3-universal/generator/tolerances.py`) et se recopient ainsi :
  1. dans `generique`, entre parenthèses à côté de la valeur principale de la première phrase :
     « R1 est une résistance de 470 Ω (tolérant : 330–560 Ω, jamais ≥ 1 kΩ [estimé]), … » ;
  2. dans `generique`, une dernière phrase « Valeur tolérante : … » ou « Valeur précise : … » qui
     dit pourquoi ;
  3. dans `plus_loin`, un paragraphe **Précise ou tolérante ?** (ou **Précis ou tolérant ?**) qui
     développe la raison (limite physique, mesure, simulation) et rappelle l'étiquette de preuve.
  Une variante ne couvre que des profils qui ont la même tolérance (sinon, la scinder : R39, R58,
  C2). Le contrôle `scripts/controles/fiches.mjs` vérifie que la tolérance des données est dans une
  parenthèse du texte générique (seule, ou après la valeur : « (470 µF, 16 V, tolérant : 220–680 µF
  [estimé]) ») et dans le guide du profil.
- Les avertissements des pièces d'alimentation ne se réécrivent pas dans les fiches : la page de
  chaque pièce d'alimentation reprend, mot pour mot, l'avertissement du guide commun (section 8,
  « Règle. ») et les encadrés de sécurité de l'ouverture du guide du profil, avec un lien vers eux.

## Contrôle « aucun chiffre sans étiquette » (bloquant)

`scripts/controles/fiches.mjs`, règle écrite dans `lib/fiches.mjs`. Un nombre suivi d'une unité
(V, mV, A, mA, µA, Ω, kΩ, k, MΩ, F, µF, nF, pF, W, Hz, Wh, mAh, Ah, VA, ms, µs, °C…) passe
seulement si :

1. une étiquette est dans la même phrase ;
2. ou c'est la valeur nominale de la pièce (champ `valeur` des données, ou `nominal` de la fiche) ;
3. ou c'est la valeur nominale d'une autre pièce citée par sa référence dans la même phrase ;
4. ou c'est une tension nommée de la carte : 3,3 V, 5 V, 12 V, 230 V (noms des rails et des
   sources) ou 5,2 V (consigne de réglage des guides msp1 et ffp5cs 12 V).

Une phrase se termine par `.`, `!`, `?`, `;` ou une fin de ligne.

Les textes de tolérance et d'alternatives produits par `lib/tolerances.mjs` et
`data/alternatives.yml` suivent la même règle : chacun porte son étiquette, écrite à la fin.

## Autres contrôles bloquants des fiches

Toujours dans `scripts/controles/fiches.mjs` (lancé par `npm run verifier`) :

- les champs de tolérance des données se lisent : classe `PRÉCIS` ou `TOLÉRANT`, plage à deux bornes
  qui encadrent la valeur posée (ou valeur seule, « rapport… », « toute valeur… »), étiquette de
  preuve présente ;
- `data/alternatives.yml` est bien formé, et une alternative `[à vérifier]` ne cite pas de fichier
  source ;
- aucune page `/piece/…` ne montre une note de travail (« prompt », « à trancher avec »), une valeur
  cassée (`undefined`, `NaN`, `[object`), une valeur en notation des données (« 4.7k ») ni une
  étiquette de preuve restée entre crochets ;
- le mode Souder et l'Explorer disent la même chose de chaque pièce que sa fiche (valeur, rôle,
  « alimentation », adresse de la fiche).

Tests : `tests/tolerances.test.mjs` et `tests/fiches-regles.test.mjs` (sans navigateur),
`tests/fiches.test.mjs` (dans un navigateur).
