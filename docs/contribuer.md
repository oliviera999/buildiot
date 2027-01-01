# Recettes pour contribuer

Avant tout : lire [`CLAUDE.md`](../CLAUDE.md) (règles et pièges). Après chaque changement :

```bash
npm run build && npm run pdf && npm run verifier && npm test
```

Le travail se fait sur une branche, puis dans une PR. Jamais de push sur `main`.

## Ajouter ou modifier une fiche pièce

1. Ouvrir `data/fiches/<famille>.yml` et trouver la référence (`R57:`).
2. Écrire ou corriger `generique` (texte court) et `plus_loin` (« Pour aller plus loin »).
3. Une variante par groupe de profils où la pièce a le même rôle et la même tolérance. Chaque
   couple (profil, référence) posé est couvert par une seule variante.
4. Chaque chiffre électrique porte son étiquette dans la même phrase.
5. Ne pas recopier la valeur, le brochage, le sens, la tolérance ni les alternatives : la page les
   ajoute toute seule.

Schéma et règles : [`data/fiches/LISEZMOI.md`](../data/fiches/LISEZMOI.md).

## Ajouter ou modifier une alternative

- Résistances et condensateurs : rien à écrire. Leurs alternatives se calculent depuis la plage
  des données de la carte.
- Autres pièces : une entrée dans `data/alternatives.yml`. La clé est la valeur de la pièce dans
  les données (`1N5822`, `BAT85`). Champs : `etiquette` (obligatoire), `liste` (pièce, `niveau`,
  `detail`), `note`.
- `[estimé]` : le repli est écrit dans le dépôt de la carte ; le site cite alors la source.
  `[à vérifier]` : connaissance générale, sans source.
- Ne rien écrire que le dépôt de la carte ne dit pas. Une alternative touche une pièce physique :
  en cas de doute, c'est un point pour Oliv (`ETAT.md`).

## Ajouter un terme au glossaire

1. Choisir la rubrique : `data/glossaire/<rubrique>.yml`. Une rubrique nouvelle se déclare dans
   `RUBRIQUES` (`lib/glossaire.mjs`).
2. Champs obligatoires : `id`, `terme`, `prio`, `court`, `source`.
3. `lier` : les formes à souligner dans les textes. Seulement des mots sans ambiguïté, en
   minuscules (sauf sigle). Une forme n'appartient qu'à une entrée.
4. `une_fois: true` pour un mot très fréquent : seule la première occurrence d'un texte est liée.
5. `sauf` pour les tournures où le mot a un autre sens : `sauf: ["pompe réservoir"]`.
6. Regarder ensuite où le mot est souligné sur le site. `npm run verifier` liste les formes qui
   ne produisent aucun lien.

Règles complètes : [`data/glossaire/LISEZMOI.md`](../data/glossaire/LISEZMOI.md).

## Modifier un guide sans toucher à la sécurité

1. Repérer si le paragraphe, la puce ou la ligne de tableau est un **passage de sécurité** : il
   contient un mot de `MOTS_SECURITE` (`scripts/figer-securite.mjs`). En cas de doute, faire le
   changement et lancer `npm run verifier` : il dit quel passage figé manque.
2. Si ce n'est pas un passage de sécurité : modifier, puis vérifier.
3. Si c'en est un : ne pas le modifier sans l'accord d'Oliv, même pour une faute de frappe (recette
   suivante).
4. Ne jamais retirer une marque `[RELIRE POLARITÉ…]`.
5. Une note pour l'enseignant s'écrit `[RELIRE OLIV : la note]`, tout dans les crochets.

## Changer un avertissement (avec l'accord d'Oliv)

1. Obtenir l'accord d'Oliv sur le nouveau texte, mot pour mot.
2. Modifier le guide.
3. Régénérer la référence : `node scripts/figer-securite.mjs`.
4. Relire le diff de `data/securite.lock.json` ligne à ligne : chaque ligne changée doit être celle
   qui était voulue, et rien d'autre.
5. Dire dans la PR quels avertissements ont changé, et pourquoi.

## Ajouter un contrôle

Créer `scripts/controles/<nom>.mjs`. Le fichier est chargé tout seul par `npm run verifier`.

```js
// Ce que ce contrôle vérifie, en une phrase.
export default function ({ modele, RACINE, SITE, err, avert, info, pages, texteBrut, normaliser }) {
  // modele : le modèle fusionné ; SITE : le dossier _site ; pages : les pages HTML construites
  // err(message) bloque la CI ; avert(message) est listé ; info(message) est affiché
}
```

Un message d'erreur dit où est le problème et quoi faire.

## Ajouter un test

- Sans navigateur (une règle de `lib/`) : `tests/<nom>.test.mjs` avec `node:test`, comme
  `tests/tolerances.test.mjs`.
- Dans un navigateur : se servir de `tests/_outils.mjs`, comme `tests/glossaire.test.mjs`.

```js
import { test, before, after } from 'node:test';
import { chromium } from 'playwright';
import { demarrerServeur, PROFILS, TELEPHONE } from './_outils.mjs';

let serveur, navigateur;
before(async () => { serveur = await demarrerServeur(); navigateur = await chromium.launch(); });
after(async () => { await navigateur?.close(); await serveur?.fermer(); });
```

  `demarrerServeur()` sert le site construit avec la politique de sécurité (CSP) de production : un
  test échoue donc si la page charge quelque chose que le site publié refuserait.
- L'API de ForêtMap ne s'appelle jamais pour de vrai : elle se simule par une route Playwright,
  comme `simulerApi` dans `tests/comptes.test.mjs`.
- Dans Souder, attendre la fin de la garde de 400 ms après une pose, et attendre l'état voulu après
  un changement d'étape (voir `CLAUDE.md`, « Tests »).

## Ajouter un point à trancher ou à vérifier

Une entrée dans `data/a-trancher.yml` (champs décrits en tête du fichier). Avec des `refs`, le
point s'affiche en bandeau jaune dans Souder, à l'étape de ces pièces. Le texte `provisoire` dit à
l'élève quoi faire en attendant : il est à écrire par Oliv. `bloque_mise_sous_tension: true` ferme
le verrou de toutes les cartes des profils cités : décision d'Oliv.

Reporter aussi le point dans `ETAT.md` (« À trancher par Oliv »).

## Afficher une image de plus, servir un fichier tiers de plus

- Une image de `source/n3u/<profil>/` : ajouter son nom (sans `.png`) à `IMAGES_CONVERTIES` dans
  `eleventy.config.js`. Sans cela, elle n'est pas publiée et `verifier` le signale.
- Un script ou une police d'un paquet npm : le copier dans `eleventy.config.js`
  (`addPassthroughCopy`) et l'ajouter à `TIERS`, pour que sa licence paraisse dans `/licences.txt`.
  Épingler la version du paquet dans `package.json`.

## Réimporter les données de la carte

```bash
node scripts/importer-n3u.mjs ../n3_firmwires
```

- Le script lit un clone propre de `n3_firmwires` et ne touche à `source/n3u/` qu'à la fin, d'un
  coup.
- Si un `etapes.json` a changé, il n'importe que les modèles 3D et le dit. Vérifier alors à la main
  que le changement ne touche pas ce que les guides citent, puis relancer avec `--accepter-etapes`.
- `--glb-seulement` ne refait que les modèles 3D.
- Ensuite : build, PDF, `verifier` (les empreintes de `PROVENANCE.json` sont contrôlées), tests.
  Relire les guides là où les données ont changé.

## Ajouter un profil

C'est un gros chantier. Il faut au moins :

1. les données de la carte pour ce profil dans `n3_firmwires`, puis l'import (`source/n3u/<id>/`) ;
2. une clé dans `data/profils.yml` (c'est elle qui crée le profil partout) ;
3. son guide `data/guides/<id>.md` ;
4. une fiche pour chaque pièce posée (`data/fiches/`) ;
5. sa couleur dans `src/assets/css/site.css` (`[data-guide='<id>']`) et son logo
   `src/assets/img/logos/n3-<id>.png` ;
6. son nombre de marques dans `MINIMUM` (`scripts/controles/relecture-polarite.mjs`) ;
7. les tests qui citent les profils par leur nom.

## En fin de PR

- `ETAT.md` : chiffres refaits (la commande est dans le tableau), points ouverts à jour.
- `CHANGELOG.md` : une entrée pour la PR.
- `docs/architecture.md` : à jour si un fichier, une clé de stockage ou une règle a changé.
