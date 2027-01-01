> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

# Chantier P — Relecture des marques de polarité et ordre C8/C9

Branche à pousser : `claude/relecture-polarite`. Fichiers à toi : `data/guides/*.md` et `docs/rapports/relecture-polarite.md`.

## Mission 1 : relire chaque marque `[RELIRE POLARITÉ …]` des cinq guides (`data/guides/*.md`)

Tu es le relecteur distinct prévu par le cahier des charges : tu n'as écrit aucun de ces textes.

Pour chaque marque, confronte le texte du guide aux données de la carte :
- `source/n3u/<profil>/etapes.json` : `pieces[].polarise`, `orientation` (`pad1`, `marque`), `nets_pastilles` ;
- les empreintes KiCad et la sérigraphie, en lisant `n3_firmwires` (`hardware/n3-universal/`, générateur `generator/generate.py`, fichiers KiCad). Lecture seule : ajoute le dépôt avec `add_repo` en accès `read`.

Vérifie à chaque fois :
- quelle patte va sur quelle pastille ;
- les repères physiques décrits (bague de la diode, méplat et broche courte des LED, patte « − » des électrolytiques, encoche des CI, ordre G-D-S ou B-C-E des boîtiers TO-92 / TO-220) ;
- leur cohérence avec le net : anode et cathode, + et −.

**Décision d'Oliv : il propose, Oliv tranche.**
- Tu **gardes toutes les marques**, même quand le texte concorde.
- Tu ne corriges le texte que pour une **erreur avérée** : contradiction démontrée avec les données ou l'empreinte. Dans ce cas, la marque reste et tu y ajoutes une note brève : `[RELIRE POLARITÉ — corrigé par relecture, à contrôler sur la carte]`.
- Un repère physique qui dépend du fournisseur (fabricant de la pièce réelle) reste ou devient `[à vérifier sur la pièce reçue]`.
- Rien d'inventé.

Rapport `docs/rapports/relecture-polarite.md` : un tableau avec une ligne par marque.

| guide | section | réf | ce que dit le guide | ce que disent les données / l'empreinte | verdict |
|---|---|---|---|---|---|

Verdicts possibles : **concorde**, **corrigé**, **à vérifier sur la carte**. Ajoute en tête un résumé chiffré, puis les cas qui demandent un contrôle physique par Oliv.

## Mission 2 : ordre des contrôles C8 et C9 (décision d'Oliv : oui, préciser)

Le guide commun (section 7 et partout où c'est dit, y compris dans les guides de profil) demande de cocher **C1 à C9 avant de brancher**. Or C8 et C9 se font **carte branchée**.

Précise l'ordre :
- C1 à C7 se font carte débranchée et doivent tous être cochés avant la première mise sous tension ;
- C8 et C9 se font ensuite, carte branchée, sous la surveillance d'un adulte, dans les conditions que le guide décrit déjà.

**Aucun avertissement ne doit être atténué ni supprimé.** Garde chaque phrase de sécurité mot pour mot et ajoute seulement la précision d'ordre. Le contrôle `npm run verifier` compare les passages de sécurité du guide à la page publiée : il doit rester vert. Note dans ton rapport les phrases touchées, avant et après.

Attention : `lib/modele.mjs` lit les contrôles du guide commun avec le motif `**Cn. Titre.** ☐ …`. Garde ce format.

## Vérifier aussi

- Le mode Souder affiche toujours C1 à C9 (`npm test`).
- Le décompte des marques RELIRE (affiché par `npm run verifier`) ne baisse pas, puisque tu ne retires aucune marque.

Modèle conseillé pour toi : lecture technique attentive. Prends ton temps et ne survole pas.
