> **Document historique (09/12/2026).** Consigne donnée à une session du chantier mené en parallèle (PR n° 3 à 8), terminé : toutes ces PR sont fusionnées depuis le 09/12/2026. Il ne décrit plus les règles en vigueur : voir
> [`CLAUDE.md`](../../../../CLAUDE.md) et [`docs/architecture.md`](../../../architecture.md). Il est gardé pour mémoire et
> n'est pas tenu à jour. Les chemins `docs/orchestration.md`, `docs/briefs/` et `docs/plan-j0.md` qu'il cite
> désignent aujourd'hui les fichiers de `docs/archives/2026-12-chantiers-paralleles/`.

## Cadre commun (à lire avant tout)

Tu es une session d'un chantier mené en parallèle sur le dépôt public `oliviera999/buildiot`. Le site statique des guides de soudure de la carte n3-universal (projet n³, lycée Lyautey) est publié sur https://buildiot.olution.info/. Une session orchestratrice coordonne : session `session_01KYTRNcR8mAeQpL7kMvwySL`.

Réponds, commente et documente **en français**. Oliv est enseignant de SVT, novice en électronique : explique les choix en mots simples. **Oliv dort et ne répondra pas** : ne lui pose aucune question, ne t'arrête pas pour attendre un feu vert. Tranche avec prudence. Si un point exige vraiment sa décision, laisse-le ouvert et documente-le dans ton rapport. Tout doit être prêt à fusionner demain matin.

**Avant de coder, lis** : `docs/orchestration.md`, qui dit qui possède quel fichier (tu ne modifies **que** les fichiers de ton chantier), puis `README.md`, `ETAT.md` et `docs/plan-j0.md`.

**Règles non négociables :**
- Branche de départ : le commit fourni (le socle commun). Pousse sur la branche indiquée ci-dessous, puis ouvre une **PR en brouillon vers `main`** avec `gh api` (`gh pr` est indisponible). **Jamais de push sur `main` ni sur `site`.** Tu ne fusionnes rien.
- Données de `source/n3u/` intactes (réimport outillé seulement, chantier Explorer). `n3_firmwires` est en **lecture seule**.
- Avertissements de sécurité (230 V, alimentation) jamais atténués ni supprimés : `npm run verifier` les contrôle mot pour mot.
- Chaque chiffre porte une étiquette : [mesuré], [simulé], [estimé] ou [à vérifier]. Rien d'inventé sur une pièce physique. Ne supprime pas les options en attente.
- Dépôt public : aucun secret, aucun nom d'élève, aucune donnée personnelle. Pas de CDN : tout est servi par le site. Toute nouvelle dépendance npm est épinglée en version exacte.
- Commits en français, se terminant par :
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: <URL de ta session>`
  La description de PR se termine par `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
  Aucun identifiant de modèle dans les commits ni dans les PR.

**Vérifications avant de pousser** (toutes vertes) :
`npm ci && pip install --break-system-packages -r requirements.txt && npm run build && npm run pdf && npm run verifier && npm test`
Ajoute des tests (`tests/<chantier>*.test.mjs`) et des contrôles (`scripts/controles/<chantier>.mjs`) pour ce que tu crées. Après avoir ouvert la PR, abonne-toi à son activité et garde la CI verte jusqu'au bout.

**Fin de chantier :**
- Écris `docs/rapports/<chantier>.md` : fait, pas fait, décisions prises, points pour Oliv, fichiers hors périmètre à changer par l'orchestrateur.
- Puis envoie un message bref à l'orchestrateur (`send_message`, session `session_01KYTRNcR8mAeQpL7kMvwySL`) : URL de la PR, état de la CI, ce qui reste.
