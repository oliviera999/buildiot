# buildiot : à lire avant de toucher au dépôt

Site statique (Eleventy) des guides de soudure de la carte n3-universal, projet n³, lycée Lyautey.
Publié sur buildiot.olution.info. Les lecteurs du site sont des **élèves de lycée** qui soudent une
vraie carte, parfois alimentée par le secteur ou une batterie.

## Langue et public

- Tout s'écrit en **français**, avec des mots simples : pages, commentaires de code, messages de
  commit, documents. Phrases courtes, pas de jargon inutile.
- Oliv, l'enseignant qui tient le dépôt, est novice en électronique et en développement. Explique
  chaque choix pour qu'il puisse le relire seul.
- Les guides tutoient l'élève.

## Règles non négociables

1. **Les avertissements de sécurité ne se retirent pas et ne s'adoucissent pas** (230 V, secteur,
   alimentation, sens des pièces, mise sous tension). Un passage de sécurité ne change qu'avec
   l'accord d'Oliv, y compris pour corriger une faute de frappe.
2. **`source/n3u/` ne se modifie jamais à la main.** C'est la copie intacte des données du dépôt de
   la carte (`n3_firmwires`). Une erreur dans ces données se signale dans `ETAT.md` (« À signaler à
   `n3_firmwires` ») et se corrige là-bas, puis par un réimport.
3. **Rien d'inventé.** Chaque chiffre électrique porte son étiquette de preuve : `[mesuré]`,
   `[simulé]`, `[estimé]`, `[calculé]` ou `[à vérifier …]`. Ce qu'on ne sait pas s'écrit
   `[à vérifier]`.
4. **On ne décide pas à la place d'Oliv.** Ce qui touche une pièce physique, la sécurité, un choix
   pédagogique ou l'interface s'écrit dans `ETAT.md` (« À trancher par Oliv ») avec les faits, et
   reste en l'état.
5. **Dépôt public** : aucun secret, aucun nom d'élève, aucune donnée personnelle, aucune adresse
   e-mail (`verifier` refuse une adresse e-mail dans une page).
6. **Aucune ressource externe** : pas de CDN, pas de police ni de script chargé d'un autre site.
   Les dépendances sont épinglées à une version exacte.
7. **Jamais de push sur `main` ni sur `site`.** Le travail passe par une branche et une PR. La
   branche `site` est écrite par la CI seulement.
8. Une marque `[RELIRE POLARITÉ…]` ne se retire pas sans Oliv : `verifier` refuse que leur nombre
   baisse.

## Vérifier, dans cet ordre

```bash
npm ci
pip install -r requirements.txt
npx playwright install chromium   # une fois par machine
npm run build && npm run pdf && npm run verifier && npm run chrono && npm test
```

- `npm run verifier` a besoin du site **et** des PDF : sans `npm run pdf`, il rend des erreurs
  « PDF absent ».
- `npm test` a besoin du site, des PDF et de Chromium. Il dure près de 5 minutes (321 tests le
  01/01/2027) et lance un navigateur.
- Une erreur de `verifier` bloque la PR. Un avertissement passe, mais il se lit.
- WeasyPrint demande des bibliothèques du système : voir `README.md`.
- Versions de la CI : Node 22, Python 3.13.

## Pièges connus

**Sécurité des textes**

- Un paragraphe, une puce ou une ligne de tableau d'un guide qui contient un mot de la liste
  `MOTS_SECURITE` (`scripts/figer-securite.mjs`) est un **passage de sécurité**. La liste est large :
  « jamais », « sens », « alimentation », « batterie », « source », « attention »… Son texte exact
  est figé dans `data/securite.lock.json`. Le changer fait échouer `verifier`.
- Après un changement **validé par Oliv** : `node scripts/figer-securite.mjs`, puis relire ligne à
  ligne le diff de `data/securite.lock.json`. Chaque ligne changée doit être voulue. Ne jamais
  régénérer la référence pour faire passer un contrôle.
- Le texte des guides est aussi comparé mot pour mot à la page construite.

**Textes et marques**

- Une marque `[RELIRE …]` disparaît du site avec tout ce qui est dans ses crochets. Un complément
  s'écrit **dans** les crochets : `[RELIRE OLIV : pour les rôles]`. Écrit après, il resterait
  affiché à l'élève (contrôle `contenu.mjs`).
- La casse des marques compte : `[Mesuré]` n'est pas reconnu.
- Le rendu pose une **espace insécable** avant `: ; ? ! »` et après `«`. Un test ou un contrôle qui
  compare un texte rendu doit comparer « aux espaces près ».
- Le motif `**Cn. Titre.** ☐ … ☐ …` de la section 7 du guide commun est lu par `lib/modele.mjs`
  pour fabriquer les contrôles de Souder. Le changer casse les contrôles.
- Les cases cochées d'une carte sont rangées par position (`"C1.0"`, `"C1.1"`…). Changer l'ordre
  des cases d'un contrôle déplace les coches des cartes déjà commencées.

**Données**

- `data/profils.yml` est la seule liste des profils. `data/profils.yml`, `data/a-trancher.yml` et
  le glossaire **refusent un champ inconnu** : le build s'arrête. Pour les fiches, c'est `verifier`
  qui le refuse.
- Une image de `source/n3u/` n'est publiée que si elle est dans `IMAGES_CONVERTIES`
  (`eleventy.config.js`). Sinon `verifier` signale une image manquante.
- Un fichier tiers de plus servi par le site = une ligne de plus dans `TIERS`
  (`eleventy.config.js`), pour que sa licence soit publiée dans `/licences.txt`.
- Un fichier de `src/_data/*.js` n'a qu'**un export : celui par défaut**. Avec un export nommé en
  plus, Eleventy ne rend plus les mêmes données aux gabarits. Une fonction partagée va dans `lib/`.
- Les fichiers de `source/n3u/` gardent leurs fins de ligne (`.gitattributes`) : leurs empreintes
  sont contrôlées octet par octet.

**Navigateur**

- Ne pas renommer les clés de stockage : `buildiot:v1:<profil>:<carte>` (avancement),
  `buildiot:sync:v1:<profil>:<carte>` (dernier état commun avec le serveur),
  `buildiot-composants-stock` et `buildiot-composants-cartes` (page Composants). Ce que les
  utilisateurs ont déjà enregistré en dépend. La liste complète est dans `docs/architecture.md`.
- La synchronisation est une **fusion à trois états** ; l'en-tête de `src/assets/js/avancement.js`
  en est la référence écrite. Une page qui reçoit l'évènement `avancement:maj` doit adopter l'état
  reçu : sinon son prochain enregistrement efface ce qui vient d'arriver.
- `compte.js` et `avancement.js` : pas de `console.*`, jamais de jeton dans un stockage, un cookie
  ou l'adresse (contrôle `comptes.mjs`).
- L'API ForêtMap n'est appelée que depuis `https://buildiot.olution.info`. En local, le bouton de
  connexion reste masqué : c'est normal. Les tests ouvrent une porte avec `window.__buildiotApi`,
  qui n'existe que sur une copie locale (`localhost`), jamais sur le site publié.
- Tout décor d'écran va dans `@media screen` (contrôle `habillage.mjs`) : le PDF ne doit pas le voir.
- Un lien de glossaire n'est jamais posé dans un libellé de formulaire, un bouton, un titre, une
  pastille (règles dans `data/glossaire/LISEZMOI.md`).
- model-viewer est épinglé en 4.4.0 : la surbrillance de l'Explorer passe par sa scène interne.
- Chaque fiche mène à `/explorer/<profil>/?ref=<référence>` et l'Explorer ouvre sur cette pièce.
  Changer cette adresse d'un côté demande de la changer de l'autre (`src/piece/fiche.njk`,
  `src/assets/js/explorer.js`).
- L'adresse du modèle 3D porte le début de son empreinte (`?v=…`) ; `verifier` contrôle qu'elle est
  à jour.
- Dans l'Explorer, « le panneau » est le cadre de la pièce choisie. Le glossaire lie « panneau » au
  panneau solaire, sauf dans la phrase exacte « dans le panneau et sur la carte » (champ `sauf` de
  l'entrée `panneau-solaire`). Réécrire cette phrase de `src/explorer/profil.njk` ferait revenir un
  lien à contresens : adapter alors le `sauf`.
- La politique de sécurité du contenu (CSP) est dans `deploy/.htaccess`, sur une seule ligne : des
  tests et des contrôles la lisent là.

**Tests**

- Dans Souder, après une pose, la liste ne reçoit plus les appuis pendant **400 ms** (garde contre
  le double appui). Un test attend la fin de la garde (`.lots.garde`) ou avance l'horloge de la
  page : voir `poser` et `poserVite` dans `tests/souder.test.mjs`.
- Alpine montre et cache les blocs (`x-show`) **à l'image suivante**, pas dans l'instant. Après un
  geste qui change d'étape ou de vue, un test attend l'état voulu au lieu de lire tout de suite.
- Un test dans le navigateur se sert du serveur commun de `tests/_outils.mjs` (`demarrerServeur`) :
  il sert `_site/` avec la CSP du site publié et sa page 404. Ne pas recréer un serveur dans un
  fichier de test. Une page qui charge une ressource refusée par la CSP fait donc échouer le test.
- Les tests tournent un fichier après l'autre (`--test-concurrency=1`). Ne pas lancer plusieurs
  suites de tests ni plusieurs sessions lourdes en même temps sur la même machine (leçon de l'audit
  de décembre 2026).

## Où est quoi

| Dossier | Contenu |
|---|---|
| `source/n3u/` | Données de la carte, importées. Ne pas modifier. |
| `data/` | Ce qui s'écrit à la main : guides, fiches, glossaire, profils, alternatives, points à trancher. Plus `securite.lock.json`, généré. |
| `lib/` | Le modèle : lecture et fusion des données, rendu des textes. |
| `src/` | Gabarits des pages (`*.njk`), données pour les gabarits (`_data/`), styles et scripts (`assets/`). |
| `scripts/` | Import, PDF, contrôles (`verifier.mjs`, `controles/`), décompte des appuis. |
| `tests/` | Tests, avec et sans navigateur. |
| `deploy/.htaccess` | Réglages du serveur : sécurité, cache, page 404. |
| `.github/workflows/` | `verifier.yml` (chaque PR), `publier.yml` (chaque fusion dans `main`). |

- Comment tout s'assemble : [`docs/architecture.md`](docs/architecture.md).
- Recettes (ajouter une fiche, un terme, un contrôle, un test, un profil…) :
  [`docs/contribuer.md`](docs/contribuer.md).
- Où on en est, ce qui attend Oliv : [`ETAT.md`](ETAT.md).
- `docs/archives/` et les rapports de `docs/rapports/` sont des documents figés : ils ne donnent pas
  les règles en vigueur.

## En fin de travail

- Build, PDF, `verifier` et tests verts.
- `ETAT.md` à jour (chiffres, points ouverts) et une entrée dans `CHANGELOG.md` pour la PR.
- Messages de commit en français, qui disent ce qui change et pourquoi.
