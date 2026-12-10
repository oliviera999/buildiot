# buildiot

Guides de soudure interactifs de la carte **n3-universal** (projet n³, lycée Lyautey), publiés sur
**buildiot.olution.info**. Site statique : rien à installer côté serveur, rien à se connecter
pour s'en servir (l'avancement reste dans le navigateur, rangé sous le numéro de la carte).

Trois modes :

- **Souder** (par défaut) : une étape à la fois, une touche par lot de pièces identiques, une par
  pièce polarisée ou d'alimentation, avec le rappel du sens. Barre d'avancement toujours visible
  (« 18/86 · prochaine : R12 »), « Annuler » après chaque geste, pièces « pas encore reçues »
  mises de côté, verrou de mise sous tension levé seulement quand les pièces d'alimentation et
  les contrôles C1 à C7 sont faits.
- **Imprimer** : les cinq guides en page web et en PDF A4 (cases à cocher au stylo).
- **Explorer** (`/explorer/`) : la carte en 3D pour chaque profil ; toucher une pièce donne sa
  référence, son rôle, son étape et son sens.

Un **glossaire** (`/glossaire/`, 204 termes) explique les mots des guides. Dans les guides et les fiches, un mot souligné en
pointillés s'explique **sur place** : un clic ouvre sa définition dans la page en cours, sans la quitter ; sans JavaScript, le
lien mène à l'entrée du glossaire. Un index des références (R, C, D, Q, J, JP, TP…) est généré depuis les données de la carte.

Chaque pièce a aussi sa fiche (`/piece/<profil>/<ref>/`), à deux niveaux : un texte court, puis
« Pour aller plus loin ». Une connexion facultative par ForêtMap synchronise l'avancement entre
appareils ; sans compte, tout reste dans le navigateur.

## Construire

Node 22 et Python 3.12 ou plus récent.

```bash
npm ci
```

```bash
pip install -r requirements.txt
```

```bash
npm run build      # site dans _site/
```

```bash
npm run pdf        # _site/pdf/guide-<id>.pdf avec WeasyPrint (après build)
```

```bash
npm run verifier   # contrôles bloquants de la CI
```

```bash
npm test           # tests navigateur (Playwright, après build)
```

```bash
npm run chrono     # nombre de touches du mode Souder, par profil
```

`npm run dev` sert le site en local avec rechargement.

## D'où viennent les données

| Quoi | Où | Règle |
|---|---|---|
| Pièces, étapes, images d'étape | `source/n3u/<profil>/` | Copie **intacte** des sorties de `n3_firmwires` (`hardware/n3-universal/exports/guide-soudure/`), empreintes dans `PROVENANCE.json`. Se met à jour avec `node scripts/importer-n3u.mjs ../n3_firmwires`, jamais à la main. |
| Modèles 3D | `source/n3u/<profil>/n3u-<profil>.glb` et `*.boites.json` | GLB de `n3_firmwires` compressés en meshopt (sans simplification), empreintes dans `PROVENANCE.json`. `--glb-seulement` ne refait que les modèles. |
| Fiches pièces | `data/fiches/<famille>.yml` | Schéma dans `data/fiches/LISEZMOI.md`. Valeur, brochage, sens et étape ne sont pas recopiés : ils viennent de `source/n3u/`. |
| Textes des guides | `data/guides/<id>.md` | Importés une fois des Docs (avec leur révision), puis modifiés ici. Encadrés d'Olu : `:::olu <portrait>`. |
| Glossaire | `data/glossaire/*.yml` | Une seule source : page `/glossaire/`, `/glossaire.json` et liens automatiques dans les textes. Schéma dans `data/glossaire/LISEZMOI.md`. Chaque chiffre porte son étiquette (contrôle bloquant). |
| Profils, couleurs, choix d'entrée | `data/profils.yml` | |
| Points à trancher ou à vérifier | `data/a-trancher.yml` | Restent affichés tant qu'ils ne sont pas tranchés. |

Repères dans les textes : `[mesuré]`, `[simulé]`, `[estimé]`, `[calculé]` deviennent une
étiquette ; `[à vérifier …]` est surligné en jaune ; `[PHOTO …]`, `[IMAGE …]`, `[À COMPLÉTER …]`
s'affichent « à venir » ; `[RELIRE …]` est retiré du site et des PDF (et compté par `verifier`).

`lib/modele.mjs` fusionne tout en un seul modèle, qui sert au site, aux PDF et aux contrôles.

## Publication

- Chaque PR passe `.github/workflows/verifier.yml` : build, PDF, contrôles, tests navigateur.
  Les contrôles propres à un chantier s'ajoutent dans `scripts/controles/*.mjs` (chargés par
  `verifier`).
- Chaque fusion dans `main` lance `.github/workflows/publier.yml`, qui remplace la branche
  **`site`** par le contenu de `_site/`. Personne n'écrit sur `site` à la main ; pas de push
  direct sur `main`.
- Sur le serveur (cPanel), une tâche planifiée récupère `site` dans le dossier publié, par
  exemple toutes les 5 minutes :

  ```bash
  cd ~/buildiot.olution.info && git fetch -q origin site && git reset -q --hard origin/site
  ```

  (le dossier est un clone de ce dépôt sur la branche `site` ; `.htaccess` bloque l'accès à `.git`).

## Règles du dépôt

Dépôt public : aucun secret, aucun nom d'élève, aucune donnée personnelle. Les avertissements de
sécurité des guides (230 V, alimentation) sont repris tels quels, jamais atténués : `verifier`
contrôle qu'ils sont tous présents, mot pour mot, dans les pages. Le logo n³ et les portraits
d'Olu sont publiés avec l'accord d'Oliv, dans la charte du projet. Licence : à décider.

État du chantier : [`ETAT.md`](ETAT.md).
