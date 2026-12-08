# État du chantier buildiot

_Dernière mise à jour : 08/12/2026 (soir) — arrêt J0, en attente du feu vert d'Oliv._

## Fait
- **J0 — Plan** : structure du dépôt, schéma des données, écarts avec `etapes.json`, essai de
  compression du 3D → [`docs/plan-j0.md`](docs/plan-j0.md).
- **Les cinq Docs des guides sont retrouvés et lus** (plus le document d'analyse du site) :
  le blocage « textes des guides » est levé. Croisement guides ↔ `etapes.json` : toutes les
  pièces posées sont citées, les listes de pièces d'alimentation concordent, sauf J1 (§ 4, n° 4).
- PR ForêtMap n° 856 (retour Google vers `buildiot.`) : **fusionnée**.

## En attente d'Oliv (pour démarrer J1)
1. **Feu vert sur le plan J0**, et sur la proposition « plus loin par type » (§ 3 du plan).
2. **Source des textes** : import unique des Docs dans `data/`, puis les Docs passent en archive
   (§ 4, « Import des textes »). Oui / non ?
3. **J1 compte comme pièce d'alimentation** en n3pp et ffp5cs 12 V (règle la plus prudente,
   comme dans les guides) : oui / non ? (§ 4, n° 4)
4. **LED5 à l'étape 4 et J2 à l'étape 5**, comme dans les guides : je les note « décidés » ? (§ 4, n° 2 et 3)
5. **Accord de diffusion** pour le logo n³ et les portraits d'Olu (dépôt et site publics).

## À trancher plus tard (ne bloque pas J1, reste affiché « à trancher »)
- JP22 sur ffp5cs 230 V : attend la mesure du bloc 5 V sous charge.
- Proposition : ouverture (J5) bloquée tant qu'il reste une marque `[RELIRE POLARITÉ — OPUS]`
  (36 au total) ; relecture par un agent distinct pendant J2, puis par Oliv.

## Questions ouvertes (ne bloquent pas J1)
- Licence du dépôt public.
- Audience de l'application Google (domaine du lycée seulement ou externe).
- Les 8 marqueurs `[IMAGE …]` du guide commun et les 60 `[PHOTO …]` : à fournir ou à retirer
  (affichés « photo à venir » en attendant).
- Fichiers du projet « Pcb » (charte, contexte, état de la carte) : non accessibles depuis une
  session Claude Code ; la charte appliquée est celle du cahier des charges.

## Jalons
| Jalon | État |
|---|---|
| J0 Plan | ✅ fait, arrêt |
| J1 Souder + Imprimer | à faire |
| J2 Fiches pièces | à faire |
| J3 Explorer | à faire |
| J4 Comptes (ForêtMap) | à faire |
| J5 Recette et ouverture | à faire |
