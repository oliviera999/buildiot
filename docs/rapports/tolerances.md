> **Rapport figé (10/12/2026).** Rapport des chantiers « précis ou tolérant » (PR n° 9 et 11). Il n'est plus
> tenu à jour : il décrit l'état de ce jour-là. Ce qui restait ouvert est repris dans [`ETAT.md`](../../ETAT.md)
> (mise à jour du 01/01/2027). Le site d'aujourd'hui est décrit dans
> [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md). Depuis : un quatrième niveau d'alternative, « à éviter » (PR n° 14), et
> les alternatives des pièces autres que résistances et condensateurs sont écrites dans `data/alternatives.yml`
> (PR n° 18).

# Précis ou tolérant : les textes du site (suite de n3_firmwires, PR n° 135)

Demande d'Oliv : ajouter, entre parenthèses, à côté de la valeur principale de chaque résistance et de
chaque condensateur, la tolérance, et dire dans la description du composant pourquoi la valeur est
précise ou tolérante.

## Source des chiffres

`hardware/n3-universal/generator/tolerances.py` (dépôt `n3_firmwires`) est la seule source. Ses chiffres
arrivent ici par `source/n3u/<profil>/etapes.json` (champs `classe`, `plage`, `plage_condition`,
`plage_tag`, `plage_note`, `bagues`), importé au commit `f84a971`. Seuls ces champs ont changé dans les
`etapes.json` depuis l'import précédent (`cd64d8a`) : vérifié pièce par pièce pour les quatre profils.
L'import s'est donc fait avec `--accepter-etapes` (nouvelle option du script). La planche
`couleurs-resistances.svg` est importée avec eux et servie en `/img/couleurs-resistances.svg`.

## Ce qui change sur le site

| Où | Changement |
|---|---|
| Fiches (`data/fiches/resistances.yml`, `condensateurs.yml`) | 91 textes : plage entre parenthèses dans la première phrase, phrase « Valeur tolérante / précise : … » à la fin du texte court, paragraphe **Précise ou tolérante ?** dans « Pour aller plus loin ». |
| Page d'une fiche | Plage à côté de la valeur du titre, encadré « Valeur précise / tolérante » (texte et couleur), plage, bagues à 4 bagues (et à 5 bagues pour les valeurs « ±1 % »). |
| Liste des pièces, Souder, Explorer | Classe et plage à côté de la valeur (par lot dans Souder ; par pièce quand un lot mélange précis et tolérant). |
| Guides (`data/guides/*.md`) | Plage entre parenthèses dans la colonne Valeur de chaque tableau de résistances et de condensateurs ; paragraphe « Précise ou tolérante ? » dans le guide commun (avec le lien vers la planche des bagues) et dans chaque guide de profil. |
| Contrôle (`scripts/controles/fiches.mjs`) | Bloquant : la plage des données est dans le texte de la fiche et dans le guide du profil ; le paragraphe « Précis ou tolérant ? » existe. |

Les identifiants de lots de Souder (`cle`) ne changent pas : l'avancement déjà enregistré reste valable.

## Règles tenues

- Tout chiffre ajouté porte son étiquette dans la même phrase (`[estimé]`, `[simulé]`, `[calculé]`,
  `[mesuré]`, `[à vérifier]`) ; le contrôle « aucun chiffre sans étiquette » passe.
- Les chiffres calculés dans les textes (coupures de filtre 3,4 / 1,6 / 0,72 kHz, courants de base
  0,55 et 5,5 mA, erreur de rapport des ponts) sont refaits à la main, étiquetés `[calculé]`.
- Aucune plage n'est inventée : elle vient des données ; les explications reprennent leurs
  conditions (« jamais ≥ 1k », « 5 % suffit », « JP12 en 2-3 », « ≥ 25 V obligatoire »…).

## À signaler à `n3_firmwires`

La note de C2 (msp1) dit « 3V3 à 2,9 V avec 470 µF » ; la fiche C2 du site donne 3,05 à 3,10 V (boost à
5,2 V) et 2,97 V (boost à 5,1 V) `[simulé]`. Le texte ajouté ne répète pas ce chiffre : il renvoie aux
chiffres de la fiche.

## Suite : tolérances partout, alternatives, page Composants

- Les alternatives sont déduites de la plage des données (série E12 pour les résistances, E6 pour les
  condensateurs) et classées : **bonne** (voisine de la valeur posée), **correcte** (dans la plage, plus
  éloignée), **limite** (au bord de la plage). Une valeur précise n'a pas d'alternative ; « ±1 % conseillé »
  accepte du 5 % avec une erreur plus grande, « hors circuit » accepte toute valeur. Elles portent
  l'étiquette de la plage dont elles sortent (`lib/tolerances.mjs`, `alternatives()`).
- Affichage : « Avant de commencer » et « À reprendre » (mode Souder), « Déjà posées », fiche (encadré et
  « Voir aussi »), liste des pièces, Explorer (liste et panneau), colonne « À reprendre » du tableau
  enseignant (`/compte/cartes/`, d'après les pièces « pas encore reçues » de chaque carte).
- `/composants/` : une ligne par (famille, valeur, empreinte), avec les tolérances distinctes de ses
  repères, les alternatives, la quantité selon le nombre de cartes de chaque modèle, « J'en ai déjà »
  (mémorisé dans le navigateur) et « À se fournir » ; export CSV.
- Défaut corrigé : la phrase « Toute valeur de … convient » des fiches de résistances à plage décimale
  (4,7–22 kΩ…) était coupée à la virgule (« Toute valeur de 4 convient »). Les textes sont régénérés.
