# buildiot

Guides de soudure interactifs de la carte **n3-universal** (projet n³, lycée Lyautey), publiés sur
**buildiot.olution.info**.

C'est un site statique : le serveur ne calcule rien. On s'en sert sans compte : l'avancement d'une
carte reste dans le navigateur, rangé par profil et par numéro de carte. Une connexion facultative
par ForêtMap le réunit d'un appareil à l'autre, sans rien écraser.

La carte existe en quatre **profils** (msp1, n3pp, ffp5cs 230 V, ffp5cs 12 V). Chaque profil a son
guide ; un guide commun explique les gestes et les contrôles.

## Ce que le site propose

Le menu du haut a cinq entrées :

- **Souder** (`/souder/`) : une étape à la fois, un appui par lot de pièces identiques, un appui
  par pièce qui a un sens ou qui touche à l'alimentation. La barre dit où on en est et quelle est
  la prochaine pièce. « Annuler » défait le dernier geste. Le **verrou** de mise sous tension ne
  s'ouvre que lorsque les pièces d'alimentation sont posées, que les contrôles C1 à C7 sont cochés
  et qu'aucun point ouvert marqué bloquant ne reste (`data/a-trancher.yml`).
- **Imprimer** (`/imprimer/`) : les cinq guides en page web (`/guide/<id>/`) et en PDF A4, avec
  des cases à cocher au stylo.
- **Composants** (`/composants/`) : toutes les pièces des cartes choisies, avec leur tolérance et
  leurs alternatives. Filtres, stock personnel gardé dans le navigateur, export CSV.
- **Explorer** (`/explorer/<profil>/`) : la carte en 3D. Toucher une pièce donne sa référence,
  son rôle, son étape et son sens, avec un lien vers sa fiche. Des boutons repèrent les pièces qui
  ont un sens, celles d'alimentation et les cavaliers. La liste des pièces marche aussi sans la 3D.
  Chaque fiche mène à sa pièce sur la carte (`/explorer/<profil>/?ref=R24`).
- **Glossaire** (`/glossaire/`) : les mots des guides, expliqués. Partout sur le site, un mot
  souligné en pointillés ouvre sa définition sur la page en cours. Sans JavaScript, le lien mène à
  la page du glossaire.

S'y ajoutent, sans entrée dans le menu :

- les **fiches pièces** (`/piece/<profil>/<référence>/`) : une fiche par pièce et par profil, à
  deux niveaux (un texte court, puis « Pour aller plus loin ») ;
- les **vues des cavaliers** (`/cavaliers/<profil>/`) : un plan de la carte vue de dessus, avec la
  position du capuchon et le rôle de chaque cavalier ; une page A4 à imprimer par profil ;
- le **compte** : bouton « Se connecter avec ForêtMap », affiché seulement quand ForêtMap répond.
  Connecté, l'avancement de la carte ouverte est fusionné avec celui du serveur : ce qui a été fait
  sur un autre appareil s'ajoute, au lieu d'être écrasé ;
- la **vue enseignant** (`/compte/cartes/`) : pour un compte enseignant connecté, l'avancement de
  chaque carte (pièces posées, verrou, pièces à reprendre). Chaque ligne ouvre la carte dans Souder.

**Précis ou tolérant.** À côté de la valeur de chaque résistance et de chaque condensateur, le site
écrit si elle est précise (on ne la change pas) ou tolérante (une plage de valeurs convient), avec
l'étiquette de preuve des données de la carte. Presque toutes les pièces ont des **alternatives**
(bonne, correcte, limite, à éviter), dans un bloc à déplier.

## Installer et vérifier

Versions de la CI : **Node 22** et **Python 3.13**. Les dépendances sont épinglées
(`package-lock.json`, `requirements.txt`).

```bash
npm ci
```

```bash
pip install -r requirements.txt
```

Sur une distribution Linux récente, `pip` refuse parfois d'installer hors d'un environnement
virtuel : crée-le d'abord (`python3 -m venv .venv`, puis `. .venv/bin/activate`).

WeasyPrint (les PDF) a besoin de bibliothèques du système. Sous Ubuntu 24.04, la CI installe :

```bash
sudo apt-get install -y --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0
```

Les tests ouvrent un vrai navigateur. Une fois par machine :

```bash
npx playwright install chromium
```

Puis, **dans cet ordre** (c'est la suite de la CI) :

```bash
npm run build      # le site, dans _site/
```

```bash
npm run pdf        # les cinq PDF, dans _site/pdf/ (après build)
```

```bash
npm run verifier   # contrôles bloquants (après build ET pdf)
```

```bash
npm run chrono     # nombre d'appuis du mode Souder, par profil
```

```bash
npm test           # tests, avec et sans navigateur (après build et pdf)
```

Les tests dans le navigateur passent par un serveur local commun (`tests/_outils.mjs`), qui sert
le site avec la politique de sécurité (CSP) du site publié. ForêtMap y est simulé : aucun appel
réel.

`npm run dev` sert le site en local et le reconstruit à chaque changement. En local, le bouton de
connexion reste masqué : c'est voulu (ForêtMap n'est appelé que depuis le site publié).

## D'où viennent les données

Rien n'est recopié à la main d'un endroit à l'autre : chaque information a une seule source.

| Quoi | Où | Règle |
|---|---|---|
| Pièces, étapes, images d'étape, planche des bagues | `source/n3u/<profil>/etapes.json`, `*.png`, `source/n3u/couleurs-resistances.svg` | Copie **intacte** des sorties du dépôt de la carte, `n3_firmwires` (`hardware/n3-universal/exports/`). Jamais modifiée à la main : `node scripts/importer-n3u.mjs ../n3_firmwires` (options `--glb-seulement`, `--accepter-etapes`). Le script n'écrit rien dans `source/n3u/` avant d'avoir tout préparé. Les empreintes sont dans `source/n3u/PROVENANCE.json` et contrôlées. |
| Modèles 3D | `source/n3u/<profil>/n3u-<profil>.glb` | Modèles de `n3_firmwires`, compressés à l'import (meshopt, sans simplification). L'en-tête du modèle donne aussi le contour de la carte et la broche 1 des cavaliers. L'adresse publiée porte le début de l'empreinte du fichier (`?v=…`). |
| Place des pièces | `source/n3u/<profil>/n3u-<profil>.boites.json` | Fichier **dérivé** : boîtes mesurées sur le modèle d'origine au moment de l'import. Il n'existe pas dans `n3_firmwires`. |
| Tolérances | champs `classe`, `plage`, `plage_condition`, `plage_tag`, `bagues` de `etapes.json` | Mis en forme par `lib/tolerances.mjs`, jamais ressaisis. |
| Alternatives | résistances et condensateurs : calculées depuis la plage ; autres pièces : `data/alternatives.yml` | Forme décrite en tête du fichier. Chaque entrée porte son étiquette de preuve. |
| Textes des guides | `data/guides/<id>.md` | Importés une fois des Docs (avec leur révision), puis modifiés ici. Encadrés d'Olu : `:::olu <portrait>`. |
| Avertissements de sécurité, figés | `data/securite.lock.json` | Copie exacte de chaque passage de sécurité des guides. Jamais modifiée à la main : `node scripts/figer-securite.mjs`, après accord d'Oliv. |
| Fiches pièces | `data/fiches/<famille>.yml` | Schéma dans `data/fiches/LISEZMOI.md`. Valeur, brochage, sens et étape viennent de `source/n3u/`. |
| Glossaire | `data/glossaire/<rubrique>.yml` | Schéma et règles des liens dans `data/glossaire/LISEZMOI.md`. |
| Profils | `data/profils.yml` | **Seule liste des profils** : le site, les contrôles et les tests la lisent. Nom, résumé, question de départ. |
| Points à trancher ou à vérifier | `data/a-trancher.yml` | Champs décrits en tête du fichier. Un point non décidé s'affiche en bandeau jaune dans Souder. |
| Images publiées | liste `IMAGES_CONVERTIES` de `eleventy.config.js` | Seules les images qu'une page affiche sont converties et publiées. |
| Fichiers tiers (Alpine, model-viewer, décodeur meshopt, polices) | `node_modules`, liste `TIERS` de `eleventy.config.js` | Copiés au build, versions épinglées, aucun CDN. Leurs licences sont publiées dans `/licences.txt`. |
| Logos, portraits d'Olu | `src/assets/img/` | Venus des Docs des guides. |

Comment ces sources deviennent le site : [`docs/architecture.md`](docs/architecture.md).

## Repères dans les textes

Ces marques s'écrivent entre crochets dans les guides, les fiches et le glossaire.

| Marque | Rendu |
|---|---|
| `[mesuré]`, `[simulé]`, `[estimé]`, `[calculé]` | Étiquette de preuve, toujours affichée. |
| `[à vérifier …]`, `[À VÉRIFIER …]`, `[À CONFIRMER …]` | Surligné en jaune, toujours affiché. |
| `[PHOTO …]`, `[IMAGE …]`, `[À COMPLÉTER …]` | Emplacement « à venir », affiché. |
| `[RELIRE …]` | Note pour l'enseignant : retirée du site et des PDF, avec tout ce qui est **dans** les crochets. |
| `☐` | Case à cocher. |

Deux règles, contrôlées par `npm run verifier` :

- un complément de relecture s'écrit **dans** les crochets : `[RELIRE OLIV : pour les rôles]`. Écrit
  après la marque, il resterait sous les yeux de l'élève ;
- la casse compte : `[Mesuré]` n'est pas reconnu et resterait affiché entre crochets.

Tout chiffre électrique porte une étiquette de preuve (règle dans `data/fiches/LISEZMOI.md`).

## Publication

- Le travail se fait sur une branche, puis dans une **PR**. Chaque PR passe
  `.github/workflows/verifier.yml` : build, PDF, contrôles, décompte des appuis, tests.
- Chaque fusion dans `main` lance `.github/workflows/publier.yml` : build, PDF, contrôles (sans les
  tests), puis remplacement de la branche **`site`** par le contenu de `_site/`. Un lancement à la
  main ne publie que depuis `main`.
- Personne n'écrit sur `site` à la main. Pas de push direct sur `main` : c'est une convention, la
  branche n'est pas protégée dans GitHub.
- Le commit publié est écrit dans **`/version.txt`** : on peut vérifier ce qui est en ligne.
- `deploy/.htaccess` règle le serveur : page d'erreur du site (`/404.html`), en-têtes de sécurité,
  cache, compression, accès à `.git` refusé. Pages, styles, scripts et données sont redemandés à
  chaque visite (`no-cache`) ; images, PDF et modèles 3D sont gardés un jour ; les polices un an.
- Les licences des fichiers tiers servis par le site sont dans **`/licences.txt`**.

### Sur le serveur (cPanel)

Le dossier publié est un clone de ce dépôt sur la branche `site`. Une tâche planifiée y récupère
la dernière publication, par exemple toutes les 5 minutes. Commande recommandée (le nom du dossier
est à confirmer par Oliv) :

```bash
cd ~/buildiot.olution.info && git fetch -q --depth 1 origin site && git reset -q --hard FETCH_HEAD
```

Elle remplace le contenu du dossier par la dernière publication. Toute modification faite à la main
dans ce dossier est perdue : c'est voulu, rien ne s'y modifie à la main. Pour vérifier qu'elle a
tourné : `https://buildiot.olution.info/version.txt` affiche le commit de la dernière fusion dans
`main`.

Chaque publication est un commit neuf, sans lien avec le précédent : le dossier `.git` du serveur
garde donc une copie entière du site par publication. Une seconde tâche, une fois par semaine, jette
les anciennes copies :

```bash
cd ~/buildiot.olution.info && git reflog expire --expire=now --all && git gc -q --prune=now
```

Ces deux commandes ont été essayées sur une copie de travail, pas sur le serveur. Ce qui est
réellement en place sur cPanel est à confirmer par Oliv ([`ETAT.md`](ETAT.md)).

## Règles du dépôt

- Dépôt public : aucun secret, aucun nom d'élève, aucune donnée personnelle, aucune adresse e-mail.
- Les avertissements de sécurité des guides (230 V, alimentation, sens des pièces) ne sont jamais
  retirés ni adoucis. `npm run verifier` les compare à une référence figée et les retrouve mot pour
  mot dans les pages.
- `source/n3u/` ne se modifie pas à la main.
- Chaque chiffre porte son étiquette de preuve. Rien d'inventé.
- Aucune ressource chargée depuis un autre site (pas de CDN).
- Le logo n³ et les portraits d'Olu sont publiés avec l'accord d'Oliv, dans la charte du projet.
- Licence du dépôt : à décider.

Le détail, les commandes dans l'ordre et les pièges connus : [`CLAUDE.md`](CLAUDE.md).

## Les autres documents

| Document | Ce qu'on y trouve |
|---|---|
| [`ETAT.md`](ETAT.md) | Où on en est, les chiffres du jour, ce qui attend Oliv. |
| [`CHANGELOG.md`](CHANGELOG.md) | Ce que chaque PR a apporté. |
| [`CLAUDE.md`](CLAUDE.md) | Règles et pièges, pour toute session ou tout contributeur. |
| [`docs/architecture.md`](docs/architecture.md) | Comment le site est fait, fichier par fichier. |
| [`docs/contribuer.md`](docs/contribuer.md) | Recettes : ajouter une fiche, un terme, un contrôle, un test… |
| [`docs/rapports/`](docs/rapports/) | Rapports de chantier (figés) et compte rendu de l'audit de décembre 2026. |
| [`docs/archives/`](docs/archives/) | Documents historiques : plan d'origine, consignes du chantier parallèle. |
