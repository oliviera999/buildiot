# Glossaire n³

Un fichier YAML par rubrique (liste ordonnée dans `lib/glossaire.mjs`, `RUBRIQUES`). **Une seule source** : le glossaire
se rend à trois endroits à partir de ces fichiers — la page `/glossaire/`, le fichier `/glossaire.json`
(lu par `src/assets/js/glossaire.js`, qui ouvre la définition sur la page en cours sans la quitter) et les liens
posés sur les mots, dans tout le contenu des pages (voir « Où les liens sont posés »).

## Une entrée

```yaml
- id: cavalier                 # obligatoire, unique : lettres minuscules, chiffres, tirets
  terme: cavalier (capuchon, jumper)    # titre affiché
  aussi: [capuchon, jumper]    # synonymes (n'ajoutent aucun lien) ; ceux que le titre porte déjà ne sont pas répétés à l'écran
  lier: ["cavalier", "cavaliers"]  # formes liées automatiquement : chaque occurrence, dans tout le contenu des pages
  une_fois: true               # facultatif, pour un terme très fréquent : seule la première occurrence d'un texte est liée
  sauf: ["pompe réservoir"]    # facultatif : contextes où le mot a un autre sens et n'est pas lié (homonymes)
  prio: 1                      # 1 indispensable à un élève novice, 2 utile, 3 pour aller plus loin
  court: "…"                   # niveau 1 : définition en une phrase (Markdown en ligne). Obligatoire.
  pourquoi: "…"                # niveau 2 : « pourquoi ça compte ». Facultatif ; interdit en priorité 3.
  plus: |-                     # niveau 3 : « pour aller plus loin ». Facultatif ; interdit en priorité 3.
  confondre: "…"               # « Ne pas confondre » (collisions de noms)
  voir: [embase, jp22]         # renvois (id existants)
  nominal: ["4,2 V"]           # grandeurs de fiche technique admises sans étiquette dans cette entrée
  source: "guide commun, section 6"   # obligatoire : où le terme est attesté sur le site (ou « connaissance générale »)
```

Obligatoires : `id`, `terme`, `prio`, `court`, `source`. Tout autre champ est refusé (faute de frappe repérée à la construction).

- Renvoi dans un texte : `[[id]]` ou `[[id|texte affiché]]`.
- **Chaque chiffre électrique porte son étiquette** (`[mesuré]`, `[simulé]`, `[estimé]`, `[calculé]`, `[à vérifier …]`),
  sauf une tension nommée de la carte (3,3 V, 5 V, 12 V, 230 V, 5,2 V), une valeur nominale d'une pièce de la carte, ou un
  `nominal` déclaré. Même règle que pour les fiches (`lib/fiches.mjs`), vérifiée par `scripts/controles/glossaire.mjs`.
- Pas de `[RELIRE …]` dans le glossaire. Ce qui n'est pas établi s'écrit `[à vérifier …]`.
- Aucun nom d'élève ; aucune donnée personnelle.
- **Guillemets** dans les listes (`aussi`, `lier`, `sauf`, `voir`, `nominal`) dès qu'une valeur porte une virgule ou n'est
  qu'un nombre : sans eux, YAML coupe `[5,2 V]` en `5` et `2 V`, et lit `104` comme un nombre. La construction le refuse.

## Où les liens sont posés

- **Chaque occurrence** d'une forme `lier` est liée, dans tout le contenu (`<main>`) de toutes les pages sauf `/glossaire/`,
  et dans les textes que Souder et Explorer affichent (rôles, consignes, cases des contrôles).
- `une_fois: true` : seule la première occurrence d'un texte est liée. Un « texte » est une section de guide, une ligne
  (rôle, case), puis la page entière : dans un guide, le mot est donc lié une fois par section.
- **Casse** : une occurrence est liée si elle est écrite comme la forme déclarée, ou avec sa seule première lettre en
  majuscule (début de phrase). `commande` lie « commande » et « Commande », pas « COMMANDE.md ». `AUTO` ne lie que
  « AUTO ». Déclare donc la forme en minuscules, sauf pour un sigle ou un nom propre.
- Une forme ne finit pas par une ponctuation (`LDR`, pas `LDR,` : la virgule qui suit le mot est déjà acceptée).
  La forme la plus longue gagne (« module relais » avant « relais »). Espace insécable et apostrophe courbe comptent
  comme l'espace et l'apostrophe ordinaires.
- `lier` : seulement des mots sans ambiguïté. Un terme ambigu (K, C1, A1, « pont ») n'est jamais lié automatiquement :
  son entrée porte un « Ne pas confondre ». Si un mot n'est ambigu que dans quelques tournures, écris-les dans `sauf`
  (`sauf: ["choix courant"]` : l'adjectif n'est pas lié, « le courant » l'est). Chaque valeur de `sauf` contient une
  forme `lier` de l'entrée ; elle est reconnue sans tenir compte des majuscules, même coupée par du gras ou un autre lien.
- **Aucun lien** n'est posé :
  - dans un lien, un bouton, un titre (`h1` à `h6`), un `summary`, un en-tête de tableau (`th`), une légende d'image
    (`figcaption`), un `code`, un `pre`, une marque de relecture (`mark`), un dessin (`svg`), un `script`, un `style` ;
  - dans un libellé de formulaire : `label`, `legend`, `select`, `option`, `textarea` (un appui doit cocher la case) ;
  - dans un élément de classe `preuve`, `a-venir`, `a-venir-t`, `case`, `olu-nom`, `pastille` ou `gl` ;
  - dans un attribut ou un commentaire.
- Dans les **PDF**, les liens sont retirés (`scripts/pdf.py`) : les mots y sont du texte ordinaire, comme à l'impression.
- `npm run verifier` contrôle tout cela sur le site construit, et liste pour information les formes `lier` qui ne
  produisent aucun lien. Les règles vivent dans `lib/glossaire.mjs` (`lierTermes`), testées par
  `tests/lier-termes.test.mjs`.
