# État du chantier buildiot

_Dernière mise à jour : 08/12/2026 (nuit). **Arrêt J1** : Oliv teste Souder à l'établi._

## Fait

- **J0 — Plan** ([`docs/plan-j0.md`](docs/plan-j0.md)), PR n° 1 fusionnée. PR ForêtMap n° 856
  (retour Google vers `buildiot.`) fusionnée.
- **J1 — Souder + Imprimer** (cette PR) :
  - **Données** : `source/n3u/` (copie intacte de `n3_firmwires` @ `cd64d8a`, 100 fichiers,
    empreintes dans `PROVENANCE.json`) ; textes des cinq guides importés une fois des Docs dans
    `data/guides/` (révisions 19, 25, 14, 11 et 13 : les Docs passent en archive) ; logo n³ teinté
    par guide et six portraits d'Olu (accord d'Oliv du 08/12).
  - **Mode Souder** (`/souder/<profil>/`) : numéro de carte, puis rien d'autre à refaire.
    - Réglage de départ unique : entrée choisie (n3pp et ffp5cs) et pièces « pas encore reçues ».
    - Une touche par lot de pièces identiques non polarisées, une par pièce polarisée ou
      d'alimentation, avec le rappel du sens.
    - « Annuler » après chaque geste, sans confirmation ; barre « 18/86 · prochaine : R12 »
      toujours visible.
    - Encadrés d'Olu de l'étape visibles sans rien déplier ; bandeaux jaunes pour les points à
      vérifier (J13, JP22…).
    - Verrou de mise sous tension automatique : il reste fermé tant qu'une pièce d'alimentation
      manque ou que C1 à C7 ne sont pas cochés ; C8 et C9 restent grisés jusque-là.
    - Reprise sans clic : la dernière carte du profil se rouvre seule.
  - **Touches comptées** (`npm run chrono`), toutes pièces reçues : msp1 41 pour 86 pièces,
    n3pp 41 pour 78, ffp5cs 230 V 43 pour 96, ffp5cs 12 V 55 pour 114 (plus 1 pour « C'est
    parti »). Vérifié aussi en navigateur : 40 touches sur msp1 avec une pièce mise de côté.
  - **Imprimer** : page web de chaque guide et PDF A4 WeasyPrint (couverture au logo teinté,
    sommaire avec numéros de page, cases à cocher, avertissements encadrés, lisible en noir et
    blanc). commun 12 pages, msp1 et n3pp 23, ffp5cs 24 chacun.
  - **Contrôles de la CI** (`npm run verifier`, bloquants) :
    - empreintes de `source/n3u` et schéma de `etapes.json` ;
    - aucune pièce orpheline ; ordre `poser_avant` respecté ; chaque pièce a un rôle ;
    - chaque étape a son texte ; `[RELIRE…]` absent des pages ;
    - **chaque passage de sécurité des guides retrouvé mot pour mot** dans la page du guide
      (120 passages ; essai fait : un « jamais » retiré fait échouer la CI) ;
    - liens et ancres internes ; aucune ressource externe (pas de CDN) ; aucune adresse e-mail ;
    - cinq PDF présents.
  - **Publication** : `verifier.yml` sur chaque PR ; `publier.yml` sur fusion dans `main`
    (build, PDF, contrôles, puis remplacement de la branche `site`). `.htaccess` : cache et en-têtes
    de sécurité (CSP testée : aucune erreur).
  - **Captures** téléphone et PC : [`docs/captures/`](docs/captures/).

## Décidé le 08/12/2026 (Oliv)

- Textes : tous repris, générique + « pour aller plus loin » **par référence** (fiches en J2).
- Import unique des Docs dans `data/`, Docs archivés.
- **J1 / J2 (entrée 5 V)** : l'entrée choisie au départ compte comme pièce d'alimentation ;
  sans réponse (« je ne sais pas encore »), J1 et J2 comptent tous les deux. En ffp5cs 12 V,
  J1 compte sauf si l'équipe dit ne pas s'en servir.
- LED5 à l'étape 4, J2 à l'étape 5.
- Logo n³ et portraits d'Olu publiés, avec la charte.

## À tester par Oliv à l'établi (arrêt J1)

1. Sur téléphone, `/souder/` → un profil → numéro de carte : le rythme convient-il ?
   (un appui par lot, « Annuler », reprise après fermeture du navigateur).
2. Les lots groupés : faut-il en couper certains (par exemple les 8 résistances de 10 kΩ) ?
3. Le verrou : la liste des blocages est-elle claire pour des élèves ?
4. Un PDF imprimé : lisibilité en noir et blanc, taille des cases.

## Incohérence à trancher dans le guide commun

Le guide commun demande de cocher **C1 à C9 avant de brancher**, mais **C8 et C9 se font carte
branchée**. Le site applique : C1 à C7 carte débranchée lèvent le verrou ; C8 et C9 ne
s'ouvrent qu'ensuite. Le texte du guide, lui, n'est pas modifié. **À corriger dans le texte ?**

## À trancher plus tard (affiché « à trancher » sur le site, ne bloque rien)

- JP22 sur ffp5cs 230 V : attend la mesure du bloc 5 V sous charge.
- Ordre des broches de l'OLED sur J13 : à vérifier sur le module reçu.
- Liste des pièces d'alimentation (guide commun, section 8) : proposition à valider.
- Ordre de mise sous tension du 12 V (ffp5cs 12 V) : proposé, à valider.
- Proposition : ouverture (J5) bloquée tant qu'il reste une marque `[RELIRE POLARITÉ — OPUS]` ;
  relecture par un agent distinct pendant J2, puis par Oliv. Décompte actuel des marques
  `[RELIRE…]` : commun 10, msp1 21, n3pp 21, ffp5cs 230 V 24, ffp5cs 12 V 25.

## Questions ouvertes

- Licence du dépôt public.
- Audience de l'application Google (domaine du lycée seulement ou externe) — pour J4.
- `FRONTEND_ORIGINS` et `FORETMAP_OAUTH_RETURN_ORIGINS` côté ForêtMap (variables du serveur,
  à régler par Oliv) — pour J4.
- Les marqueurs `[IMAGE …]` du guide commun et les `[PHOTO …]` : affichés « à venir » ;
  à fournir ou à retirer.
- Tâche planifiée cPanel à créer par Oliv (commande dans le [README](README.md#publication)) ;
  le sous-domaine `buildiot.olution.info` doit pointer vers ce dossier.
- `[calculé]` existe dans les guides mais pas dans la liste des étiquettes du cahier des
  charges : il est affiché comme les autres étiquettes. À garder ?

## Reporté à J2

- Fiches par référence (deux niveaux), qui remplacent les rôles repris des données pour A1,
  H1 à H7 et J2 (n3pp, ffp5cs 230 V).
- Contrôle « aucun chiffre sans étiquette » dans `data/` : il viendra avec les fiches (les
  valeurs nominales des pièces, comme « 10 kΩ », ne portent pas d'étiquette).
- Relecture des marques de polarité.

## Jalons

| Jalon | État |
|---|---|
| J0 Plan | ✅ fait |
| J1 Souder + Imprimer | ✅ fait, **arrêt : test à l'établi** |
| J2 Fiches pièces | à faire |
| J3 Explorer | à faire |
| J4 Comptes (ForêtMap) | à faire |
| J5 Recette et ouverture | à faire |
