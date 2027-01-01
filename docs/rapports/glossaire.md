> **Rapport figé (10/12/2026).** Rapport de fin du chantier du glossaire (PR n° 12, 15 et 16). Il n'est plus
> tenu à jour : les chiffres décrivent l'état de ce jour-là. Ce qui restait ouvert est repris dans
> [`ETAT.md`](../../ETAT.md) (mise à jour du 01/01/2027). Le site d'aujourd'hui est décrit dans
> [`docs/architecture.md`](../architecture.md), la suite de l'histoire dans
> [`CHANGELOG.md`](../../CHANGELOG.md). Les règles actuelles des liens sont dans
> [`data/glossaire/LISEZMOI.md`](../../data/glossaire/LISEZMOI.md).

# Rapport : glossaire (10/12/2026)

Chantier : glossaire n³, décidé avec Oliv à partir de la liste proposée le 10/12/2026 (lecture des 9 pages du site, rev 0.3.0, commit cd64d8a).
Exigence ajoutée par Oliv : **un clic sur un mot ouvre sa définition sur la page en cours, sans changement de page.**

## Ce qui est fait

- **Une source, trois rendus** : `data/glossaire/*.yml` (13 rubriques, schéma dans `data/glossaire/LISEZMOI.md`) donne
  - la page `/glossaire/` (3 niveaux : une phrase, « Pourquoi ça compte », « Pour aller plus loin » ; « Ne pas confondre » ; renvois ; filtre de recherche ; **index des références généré** depuis `source/n3u/`, jamais saisi à la main) ;
  - `/glossaire.json` (lu par `src/assets/js/glossaire.js`) ;
  - des **liens posés automatiquement** dans les guides et les fiches pièces (`lib/glossaire.mjs`, `lierTermes`, appelé par `rendre()`).
- **Clic sans changement de page** : un mot souligné en pointillés (`<a class="gl" href="/glossaire/#mot" data-gl="mot">`) ouvre une fenêtre de définition sur la page (volet bas d'écran sur téléphone, carte sous le mot sur grand écran). Échap, clic à côté ou bouton « × » la ferme et rend le focus au mot. Les renvois « Voir aussi » remplacent la définition, « Retour » revient. La fenêtre est annoncée comme dialogue non modal (`aria-haspopup`, `aria-expanded`, `role="dialog"`).
- **Repli sans JavaScript ou hors ligne** : le lien garde son adresse `/glossaire/#mot` et ouvre la page du glossaire si les définitions ne se chargent pas.
- **Sécurité des guides intacte** : le lien n'enveloppe que des mots entiers, jamais dans un titre, un lien, une marque (`[à vérifier]`, étiquette de preuve) ni un code ; le texte ne change pas d'un caractère. Le contrôle « avertissements à l'identique » de `verifier` passe sur les pages liées (18 + 19 + 21 + 39 + 34 passages retrouvés). Aucune modification de `data/guides/`.
- **PDF** : mêmes nombres de pages qu'avant (13, 25, 24, 24, 25). Les liens de glossaire sont retirés des PDF par `scripts/pdf.py` (ils pointeraient vers l'hôte fictif du PDF) ; à l'impression papier, les mots sont du texte ordinaire.
- **Contrôle bloquant** `scripts/controles/glossaire.mjs` : schéma, renvois, aucun `[RELIRE]`, **aucun chiffre électrique sans étiquette** (même règle que les fiches ; valeurs nominales des pièces de la carte admises), mentions interdites (RMS, chiffres du projet à ne pas employer), page et JSON complets, tout lien posé vise une entrée qui existe et porte son adresse de repli, index des références complet.
- **Tests navigateur** `tests/glossaire.test.mjs` : clic sans changement d'URL, Échap et focus, renvois et « Retour », volet sur téléphone, fiche pièce, mode Souder, repli hors ligne, filtre de la page, impression.

## Chiffres

232 termes : priorité 1 : 95, priorité 2 : 95, priorité 3 : 42 (niveau 1 seulement). 177 termes sont liés automatiquement (formes sans ambiguïté, déclarées dans `lier`) dans **tout le contenu des pages** (`<main>`) : guides, fiches, Souder (rôles, cases, contrôles), Explorer, accueil. Les mots très fréquents (`une_fois: true`) ne sont liés qu'à la première occurrence d'une section ; les autres, à chaque occurrence. Restent volontairement sans lien : les mots trop généraux (carte, guide, étape, geste, profil, posé) et les étiquettes de preuve, déjà des marques.

## Arbitrages appliqués (à confirmer)

| Point | Décision prise | Pourquoi |
|---|---|---|
| Collisions C1 (condensateur / contrôle), A1 (DevKit / entrée A), K (cathode / canal) | Une entrée « Ne pas confondre » chacune ; jamais liées automatiquement | Un lien posé au mauvais sens induirait en erreur |
| « Pont » : quatre sens | Quatre entrées distinctes (pont diviseur, bas de pont, pont d'écho, pont d'étain) avec renvois croisés | Le site emploie le mot dans quatre sens |
| réservoir / tampon | **réservoir** (mot du guide) ; « tampon » en synonyme | « tampon » n'apparaît dans aucun guide |
| cavalier / jumper / capuchon | **cavalier** ; les deux autres en synonymes | Mot du guide |
| parqué / ôté / sans cavalier | Trois entrées distinctes : « sans cavalier (ôté) » et « parqué (en 2-3) » ne sont **pas** synonymes (JP1 parqué en 2-3 = cavalier présent, Q7 non court-circuité) | Lecture des guides et des fiches ; à confirmer par Oliv |
| C2 msp1 (100 µF / 470 µF) | Le glossaire ne fixe aucune valeur de C2 | Conflit déjà signalé par le site |
| « RMS (non employé) » | Non repris | Résiduel |
| Étiquette `[calculé]` | Définie, avec la mention « à garder ? » | Question déjà ouverte dans `ETAT.md` |
| Abréviations internes « O / É / Ctl / AR » | **Non introduites** | Introuvables dans les 9 pages ni dans `data/guides/` : non attestées |

## Non vérifié (faute de source) : étiqueté `[à vérifier]` dans le glossaire

- Intitulés exacts de l'interface du mode Souder : lot, verrouillage, « Pas encore reçue » (lecture faite sur le texte du guide, pas sur l'interface réelle).
- Sens exact de AQUA, TANK, POTA ; définition exacte de la « veille d'urgence » ; « clé serveur 112 » (une seule mention, dans le guide n3pp).
- Rôle de pilote de Q8 sur Q7 (données : « Driver gate »).
- Calibre du fusible lame (7,5 à 10 A) et valeurs du bloc 5 V (2 A, 3 A) : repris du guide, eux-mêmes à confirmer.
- H5 : les données de la carte listent H1 à H4, H6, H7 ; voulu ou oubli ?
- Graphie « parké » (guide commun, C8) : coquille probable pour « parqué ».

## Pour Oliv

1. ~~Relire les 31 termes de priorité 1 qui n'ont pas encore de « Pourquoi ça compte » (avertissement de `verifier`, non bloquant).~~
   _Périmé (01/01/2027) : `verifier` ne rend plus cet avertissement. Il reste 11 termes de priorité 1 sans « Pourquoi ça compte »,
   tous dans les rubriques « preuves » et « notations », que le contrôle en dispense (`scripts/controles/glossaire.mjs`)._
2. Droits d'usage d'Olu et des photos de pièces réelles avant toute diffusion hors lycée (passer par `n3-diffusion-check`).
3. Choisir si le glossaire doit aussi être imprimé (annexe PDF) : non fait.

## Complément : mots repérés dans les textes (10/12/2026, 2ᵉ passe)

Relevé des mots techniques fréquents des guides et des fiches qui n'avaient pas d'entrée, puis 28 termes ajoutés : courant, état haut / état bas, entrée flottante, signal, analogique / logique, commande, téléversement, USB, alimentation, appel de courant, charge, fuite, batterie, MOSFET à canal P, conduire / bloquer / saturé, capteur, sonde, module, bobine du relais, coffret isolant, broche, bus, bruit / parasites, en série / en parallèle, valeur nominale, fiche technique, noms de signaux (LDO_IN, VIN_RAW, VBAT_DIV, ADC_E_IN, I2C_SDA, I2C_SCL) et la fiche MODULES_RELAIS. Plusieurs entrées existantes reçoivent de nouvelles formes liées (relais, masse, chargeur, secteur, bornes, languette, lisse…). Chaque nouvelle définition vient du vocabulaire des fiches ; l'intitulé des noms de signaux est à vérifier.
