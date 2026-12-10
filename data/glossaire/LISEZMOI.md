# Glossaire n³

Un fichier YAML par rubrique (liste ordonnée dans `lib/glossaire.mjs`, `RUBRIQUES`). **Une seule source** : le glossaire
se rend à trois endroits à partir de ces fichiers — la page `/glossaire/`, le fichier `/glossaire.json`
(lu par `src/assets/js/glossaire.js`, qui ouvre la définition sur la page en cours sans la quitter) et les liens
posés dans les textes des guides et des fiches.

## Une entrée

```yaml
- id: cavalier                 # obligatoire, unique : lettres minuscules, chiffres, tirets
  terme: cavalier (capuchon, jumper)    # titre affiché
  aussi: [capuchon, jumper]    # synonymes affichés (n'ajoutent aucun lien)
  lier: ["cavalier", "cavaliers"]  # formes liées automatiquement dans les textes (première occurrence par section)
  prio: 1                      # 1 indispensable à un élève novice, 2 utile, 3 pour aller plus loin
  court: "…"                   # niveau 1 : définition en une phrase (Markdown en ligne). Obligatoire.
  pourquoi: "…"                # niveau 2 : « pourquoi ça compte ». Facultatif ; interdit en priorité 3.
  plus: |-                     # niveau 3 : « pour aller plus loin ». Facultatif ; interdit en priorité 3.
  confondre: "…"               # « Ne pas confondre » (collisions de noms)
  voir: [embase, jp22]         # renvois (id existants)
  nominal: ["4,2 V"]           # grandeurs de fiche technique admises sans étiquette dans cette entrée
  source: "guide commun, section 6"   # où le terme est attesté sur le site (ou « connaissance générale »)
```

- Renvoi dans un texte : `[[id]]` ou `[[id|texte affiché]]`.
- **Chaque chiffre électrique porte son étiquette** (`[mesuré]`, `[simulé]`, `[estimé]`, `[calculé]`, `[à vérifier …]`),
  sauf une tension nommée de la carte (3,3 V, 5 V, 12 V, 230 V, 5,2 V), une valeur nominale d'une pièce de la carte, ou un
  `nominal` déclaré. Même règle que pour les fiches (`lib/fiches.mjs`), vérifiée par `scripts/controles/glossaire.mjs`.
- Pas de `[RELIRE …]` dans le glossaire. Ce qui n'est pas établi s'écrit `[à vérifier …]`.
- `lier` : seulement des mots sans ambiguïté. Un terme ambigu (K, C1, A1, « pont ») n'est jamais lié automatiquement :
  son entrée porte un « Ne pas confondre ».
- Aucun nom d'élève ; aucune donnée personnelle.
