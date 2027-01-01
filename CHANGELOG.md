# Journal des changements

Une entrée par PR fusionnée dans `main`, de la plus récente à la plus ancienne. Les dates sont
celles de la fusion (heure UTC). Chaque fusion publie le site.

Pour ajouter une entrée : le numéro de la PR, la date de fusion, son titre, puis deux ou trois
lignes sur ce qu'elle change pour qui se sert du site ou du dépôt.

## n° 19 — Suite de l'audit : Explorer, comptes et synchronisation, import, documentation (ouverte le 01/01/2027, date de fusion à écrire)

_Numéro et date à remplir à la fusion. Suite de la n° 18 ; les tests passent de 269 à 321._

- **Comptes et synchronisation.** La règle « le plus récent gagne » pouvait effacer l'avancement
  du serveur dès qu'un appareil en retard faisait un geste. Elle est remplacée par une **fusion à
  trois états** (`Avancement.fusionner`) : ce qui a été fait sur un autre appareil s'ajoute, un
  « Annuler » se propage, une horloge en retard ne fait plus perdre un geste. Une panne passagère
  de ForêtMap ne déconnecte plus ; une vraie fin de session est dite ; un envoi raté est retenté
  (5 s, 15 s, puis chaque minute) et signalé à l'élève. La clé `buildiot:v1:<profil>:<carte>`, la
  forme de l'état et l'API de ForêtMap ne changent pas. La vue enseignant calcule avec la même règle
  que Souder (`Avancement.bilan`), gagne un bouton « Réessayer » et n'est plus proposée aux moteurs
  de recherche. La porte de test `window.__buildiotApi` n'existe plus sur le site publié.
- **Explorer.** Les étiquettes posées sur la carte 3D se touchent et se cliquent, et disent
  l'essentiel (« C1 · 1000 µF / 16 V · étape 7 ») ; une pièce fine ou creuse se touche dans toute
  son emprise ; la carte entière tient dans le cadre sur téléphone. Le panneau d'une pièce mène à sa
  fiche et, pour un cavalier, à sa ligne sur le plan des cavaliers ; nouveau filtre « Cavaliers » ;
  une fiche mène à sa pièce sur la carte (`?ref=R24`). Sans 3D ou sans JavaScript, la liste reste
  utilisable. L'adresse du modèle 3D porte le début de son empreinte (`?v=…`).
- **Import de la carte.** `scripts/importer-n3u.mjs` prépare tout dans un dossier d'attente et
  l'échange d'un coup ; il refuse une option inconnue et un clone modifié ; il lit la liste des
  profils dans `data/profils.yml`. Essayé contre `n3_firmwires` : données identiques.
- **Tests et contrôles.** Un seul serveur local pour les tests dans le navigateur
  (`tests/_outils.mjs`), avec la politique de sécurité du site publié ; outils communs pour les
  contrôles ; `scripts/pdf.py` lit la liste des guides dans le site construit.
- **Documentation.** `README.md` et `ETAT.md` refaits ; nouveaux `CHANGELOG.md`, `CLAUDE.md`,
  `AGENTS.md`, `docs/architecture.md`, `docs/contribuer.md`, `docs/rapports/audit-2026-12.md` ;
  documents du chantier parallèle rangés dans `docs/archives/` ; bandeau « rapport figé » en tête
  des rapports de chantier ; champs de `data/a-trancher.yml` décrits en tête du fichier.

## n° 18 — Audit du site : corrections, vues des cavaliers, contrôle de sécurité figé (01/01/2027)

Audit complet du site par neuf audits menés en parallèle, puis corrections lot par lot. Compte
rendu : [`docs/rapports/audit-2026-12.md`](docs/rapports/audit-2026-12.md). Les tests passent de 75
à 269. Rien n'a été décidé à la place d'Oliv : ce qui attend sa réponse est dans
[`ETAT.md`](ETAT.md).

- **Contenu des guides.** Les compléments de relecture qui restaient affichés à l'élève (« pour les
  rôles. ») sont rangés dans leurs crochets : `[RELIRE … : complément]`. Q7 est dit « contourné »
  sur ffp5cs, le renvoi au contrôle C5 est corrigé, des coquilles aussi, les colonnes « Laissé
  vide » sont complétées. Aucun avertissement de sécurité n'est atténué. Nouveau contrôle
  `scripts/controles/contenu.mjs`.
- **Glossaire.** Plus de lien de définition dans les libellés de formulaire, les listes
  déroulantes et les pastilles ; mots liés à tort corrigés (nouveau champ `sauf`) ; recherche de
  `/glossaire/` ; fenêtre de définition ; nouvelles règles écrites dans
  `data/glossaire/LISEZMOI.md` et testées par `tests/lier-termes.test.mjs`.
- **Fiches, tolérances, données.** Valeurs lisibles partout (« 4,7 kΩ » au lieu de « 4.7k ») ;
  notes de travail du générateur retirées des fiches ; même rôle et même drapeau « alimentation »
  dans Souder, la fiche et l'Explorer ; étiquettes de preuve en pastille dans les fiches ; les
  alternatives des pièces autres que résistances et condensateurs passent de `lib/tolerances.mjs`
  à `data/alternatives.yml`.
- **Vues des cavaliers (nouveau).** `/cavaliers/` et `/cavaliers/<profil>/` : plan de la carte vue
  de dessus, position du capuchon et rôle de chaque cavalier, page A4 à imprimer. Tout vient des
  données de la carte et des guides (`lib/cavaliers.mjs`). Liens depuis l'accueil, Imprimer, Souder
  et les fiches des cavaliers.
- **Page Composants.** Utilisable sur téléphone ; saisie du stock sans reconstruire le tableau ;
  tri par valeur ; recherche sans accents ; export CSV plus complet ; liens vers les fiches.
- **Socle, modèle.** Référence figée des avertissements de sécurité (`data/securite.lock.json`,
  `node scripts/figer-securite.mjs`) : un avertissement retiré ou adouci fait échouer `verifier`.
  La liste des profils se lit dans `data/profils.yml` seulement. `data/profils.yml` et
  `data/a-trancher.yml` refusent un champ inconnu.
- **Habillage.** Lien « Aller au contenu », chevron commun des blocs dépliables (ouverts à
  l'impression), description et balises de partage par page, couleurs partagées déclarées une
  fois, code mort retiré (dont l'accroche « Explorer bientôt »).
- **Souder.** On peut ouvrir une deuxième carte du même profil (`?nouvelle=1`, liste des cartes
  commencées, « carte N » dans la barre) ; « Remettre à poser » par lot ; garde de 400 ms contre le
  double appui ; stockage plein signalé ; un état abîmé ne casse plus la page ; clavier et lecteur
  d'écran ; sous chaque image d'étape, une ligne dit quels emplacements restent vides sur ce profil.
- **PDF et publication.** PDF de 3,2 à 3,4 Mo au lieu de 7,3 à 7,7 Mo (images en JPEG) ; liens des
  PDF vers le vrai site ; sommaire imprimé sans double numérotation ; page 404 ; cache revalidé
  pour les pages, styles, scripts et données ; `/version.txt` et `/licences.txt` ; publication
  depuis `main` seulement ; cache du navigateur des tests dans la CI ; fins de ligne LF
  (`.gitattributes`).
- **Après vérification contre `n3_firmwires`.** Les alternatives ne disent pas plus que le dépôt de
  la carte : R39 (plus de « 5 % marche aussi »), P6KE « en attente de décision », borniers, DevKit.

## n° 17 — Souder : dire de régler l'heure de l'appareil quand l'envoi est refusé (27/12/2026)

Quand l'horloge d'un appareil avance de plus de 2 minutes, ForêtMap refuse son avancement. La barre
du mode Souder dit maintenant à l'élève de régler l'heure, au lieu d'un simple témoin rouge.

## n° 16 — Glossaire : 28 termes de plus repérés dans les textes (10/12/2026)

Relevé des mots techniques fréquents des guides et des fiches qui n'avaient pas d'entrée, puis
28 termes ajoutés (courant, état haut et état bas, signal, téléversement, USB, capteur, bobine…).

## n° 15 — Glossaire : liens partout (10/12/2026)

Les mots du glossaire sont liés dans tout le contenu des pages (accueil, fiches, Composants,
textes courts de Souder et de l'Explorer), plus seulement dans les guides et les fiches. Champ
`une_fois` pour les mots très fréquents.

## n° 14 — Alternatives pour toutes les pièces, repliées par défaut (10/12/2026)

Diodes, transistors, régulateur, LED, borniers, barrettes, supports et DevKit ont leurs
alternatives, avec un quatrième niveau, « à éviter ». Partout, « Alternatives » devient un bloc à
déplier.

## n° 13 — Menu du haut : retour à la ligne sur téléphone (10/12/2026)

Avec cinq entrées, le menu débordait sur téléphone. Il passe à la ligne sous 560 px de large.

## n° 12 — Glossaire : définition ouverte sur la page en cours (10/12/2026)

Glossaire en 13 rubriques (`data/glossaire/*.yml`), page `/glossaire/` avec recherche et index des
références. Un clic sur un mot souligné ouvre sa définition sans quitter la page ; sans
JavaScript, le lien mène à `/glossaire/`.

## n° 11 — Tolérances partout, alternatives et page Composants (10/12/2026)

La tolérance s'affiche partout où une valeur est donnée. Alternatives (bonne, correcte, limite)
calculées depuis la plage. Nouvelle page `/composants/` : pièces des cartes choisies, stock
personnel, export CSV. La vue enseignant gagne une colonne « À reprendre ».

## n° 10 — Vue enseignant : chaque carte listée ouvre son guide Souder (10/12/2026)

Dans `/compte/cartes/`, le profil et le numéro de chaque carte deviennent des liens vers
`/souder/<profil>/?carte=<n>`.

## n° 9 — Précis ou tolérant : plage entre parenthèses et explication (10/12/2026)

Suite de la PR n° 135 de `n3_firmwires`. Réimport des données de la carte (commit `f84a971`) avec
les champs de tolérance et la planche des bagues. Chaque résistance et chaque condensateur dit s'il
est précis ou tolérant, dans les fiches et les guides. L'importeur gagne l'option
`--accepter-etapes`.

## n° 8 — J4 : connexion facultative par ForêtMap et avancement synchronisé par carte (09/12/2026)

Bouton « Se connecter avec ForêtMap », affiché seulement si l'API répond. L'avancement d'une carte
se retrouve d'un appareil à l'autre. Page `/compte/cartes/` pour les enseignants. Rien n'est rangé
au nom d'un élève. Côté ForêtMap : PR n° 858 de ce dépôt-là.

## n° 7 — Habillage « atelier n³ » (09/12/2026)

Carnet à l'écran (papier ligné, photos « scotchées »), Olu dans Souder, accueil en couverture.
Les PDF ne changent pas : tout le décor est limité à l'écran.

## n° 6 — J3 : Explorer, la carte en 3D (09/12/2026)

`/explorer/<profil>/` avec model-viewer 4.4.0 servi par le site. Toucher une pièce donne sa
référence, son rôle, son étape et son sens. Repli lisible sans la 3D.

## n° 5 — J2 : fiches pièces à deux niveaux (09/12/2026)

Une fiche par pièce et par profil (`/piece/<profil>/<référence>/`), schéma dans
`data/fiches/LISEZMOI.md`. Contrôle bloquant : aucun chiffre électrique sans étiquette.

## n° 4 — Relecture des marques de polarité et ordre des contrôles C8 et C9 (09/12/2026)

35 marques relues contre le fichier de la carte : 30 concordent, 3 sont corrigées (D9 n'a pas de
K), 2 sont à vérifier sur la carte. L'ordre « C1 à C7 carte débranchée, puis C8 et C9 carte
branchée, sous la surveillance d'un adulte » est écrit dans les cinq guides.

## n° 3 — Socle des chantiers parallèles (09/12/2026)

Branche de départ des cinq chantiers menés en parallèle (PR n° 4 à 8) : chargement des contrôles
de `scripts/controles/*.mjs`, tests dans un navigateur ajoutés à la CI, politique de sécurité du
contenu (CSP) finale.

## n° 2 — J1 : mode Souder, guides imprimables et PDF, CI et publication (09/12/2026)

Premier site : données de la carte importées dans `source/n3u/`, textes des cinq guides dans
`data/guides/`, mode Souder, guides en page et en PDF, contrôles, première publication sur la
branche `site`.

## n° 1 — J0 : plan du site (08/12/2026)

Documentation seulement. Le plan est archivé :
[`docs/archives/2026-12-chantiers-paralleles/plan-j0.md`](docs/archives/2026-12-chantiers-paralleles/plan-j0.md).
