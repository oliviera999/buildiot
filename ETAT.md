# État de buildiot

_Dernière mise à jour : 01/01/2027._

Ce document dit où en est le dépôt **aujourd'hui** et ce qui attend Oliv. L'histoire est dans
[`CHANGELOG.md`](CHANGELOG.md), le fonctionnement dans [`docs/architecture.md`](docs/architecture.md),
le compte rendu de l'audit dans [`docs/rapports/audit-2026-12.md`](docs/rapports/audit-2026-12.md).

## Où on en est

- Les PR n° 1 à 18 sont **toutes fusionnées**. La n° 18 (01/01/2027) est la première partie de
  l'audit du site : corrections, vues des cavaliers, contrôle de sécurité figé.
- **La PR suivante** (celle qui apporte ce document) porte la suite de l'audit : corrections de
  l'Explorer, comptes et synchronisation refaits (fusion des états au lieu de « le plus récent
  gagne »), import de la carte durci, serveur commun des tests, documentation refaite. Détail :
  [`CHANGELOG.md`](CHANGELOG.md).
- Ce qui est **en ligne** : le 01/01/2027, `https://buildiot.olution.info/version.txt` rendait le
  commit de fusion de la n° 18 (`89122f4`), cinq minutes après la fusion. La suite de l'audit sera
  en ligne à la fusion de la PR suivante.
- La suite de vérification est verte sur la branche de cette PR : build, cinq PDF, `verifier`
  (0 erreur, 1 avertissement), 321 tests sur 321.

## Chiffres (01/01/2027)

Mesurés sur la branche de la PR qui suit la n° 18. Pour les refaire : la commande de la colonne de
droite, après `npm run build && npm run pdf`.

| Quoi | Valeur | Comment le refaire |
|---|---|---|
| Tests | 321, tous verts, dans 17 fichiers (10 avec navigateur, 7 sans) ; près de 5 minutes | `npm test` (dernières lignes) |
| Contrôles | 0 erreur, 1 avertissement : le point `liste-pieces-alim` n'a pas de référence, donc ne s'affiche nulle part | `npm run verifier` (dernière ligne) |
| Pages du site | 405 pages HTML | `find _site -name '*.html' \| wc -l` |
| Fiches pièces | 374 (msp1 86, n3pp 78, ffp5cs 230 V 96, ffp5cs 12 V 114), pour 231 textes | `npm run verifier` (ligne « fiches »), `npm run chrono` (colonne « pieces ») |
| Glossaire | 232 termes, 13 rubriques ; 177 termes ont des formes à lier, 167 produisent au moins un lien ; 20 457 liens posés | `npm run verifier` (lignes « glossaire ») |
| PDF | commun 13 pages, msp1 25, n3pp 24, ffp5cs 230 V 24, ffp5cs 12 V 25 ; 0,7 Mo pour le commun, 3,3 à 3,4 Mo pour les autres (plafond annoncé : 4 Mo) | `npm run pdf`, `npm run verifier` (ligne « publication ») |
| Appuis du mode Souder | pour poser : msp1 41, n3pp 41, ffp5cs 230 V 43, ffp5cs 12 V 55 ; au total, contrôles compris : 71, 72, 74, 86 ; 28 cases de contrôle par profil | `npm run chrono` |
| Cavaliers | embases et capuchons : msp1 12 et 7, n3pp 13 et 4, ffp5cs 230 V 17 et 5, ffp5cs 12 V 18 et 6 | `npm run verifier` (lignes « cavaliers ») |
| Modèles 3D | 3,08 à 3,34 Mo par profil ; 0,46 à 0,48 Mo une fois compressés en gzip | `npm run verifier` (lignes « explorer ») |
| Sécurité | 589 passages de sécurité figés, tous présents dans les guides | `npm run verifier` (ligne « sécurité ») |
| Marques de relecture | 39 marques `[RELIRE POLARITÉ…]` gardées | `npm run verifier` (ligne « relecture polarité ») |
| Points de `data/a-trancher.yml` | 8 : 3 décidés, 3 à trancher, 2 à vérifier ; aucun ne bloque la mise sous tension | lire le fichier |
| Données de la carte | `n3_firmwires` au commit `f84a971` (09/12/2026), importé le 10/12/2026 ; carte rev 0.3.0 | `source/n3u/PROVENANCE.json` |

## À faire par Oliv

1. **Répondre aux points « À trancher »** ci-dessous. Rien n'a été décidé à sa place.
2. **Compression du modèle 3D sur le serveur.** Le 01/01/2027, le serveur envoyait le modèle
   `n3u-msp1.glb` sans le compresser : 3 233 616 octets reçus, même en demandant du gzip. Le fichier
   `/glossaire.json` non plus n'était pas compressé ; les pages et les scripts l'étaient. La règle
   de `deploy/.htaccess` ne semble donc pas suivie par l'hébergeur pour ces deux types de fichier.
   À vérifier depuis un autre poste, puis à voir avec l'hébergement :
   `curl -sI -H 'Accept-Encoding: gzip' https://buildiot.olution.info/modeles/n3u-msp1.glb`
   (si la réponse n'a pas de ligne `content-encoding`, le modèle part entier).
3. **cPanel.** La tâche planifiée fonctionne (voir « Où on en est »). À faire : la remplacer par la
   commande recommandée du [README](README.md#sur-le-serveur-cpanel) et ajouter la tâche de
   nettoyage de la semaine. Sans cela, le dossier `.git` du serveur grossit à chaque publication
   (non mesuré sur le serveur : à confirmer avec `du -sh .git`).
4. **ForêtMap** (à confirmer par Oliv, ce dépôt ne permet pas de le voir) :
   - les variables du serveur : `FRONTEND_ORIGINS=https://buildiot.olution.info`, et
     `FORETMAP_OAUTH_RETURN_ORIGINS` complétée par `,https://buildiot.olution.info` si elle existe ;
   - l'état des PR ForêtMap n° 858 (API des comptes), n° 861 et n° 924 (refus d'un avancement daté
     en avance). Le message « régler l'heure » de Souder ne peut s'afficher qu'une fois ce refus en
     ligne côté ForêtMap.
5. **GitHub** :
   - lancer une fois « Vérifier » à la main sur `main` (onglet Actions, « Run workflow »). C'est ce
     qui met le navigateur des tests en cache pour toutes les PR ; aucun lancement sur `main`
     n'existe encore. À refaire après chaque changement de `package-lock.json` ;
   - supprimer les branches déjà fusionnées (14) : `claude/alternatives-autres-composants`,
     `claude/composants-tolerances-alternatives`, `claude/gallant-lovelace-0ozos5`,
     `claude/glossaire-mots-1796907940`, `claude/glossaire-partout-1796905608`,
     `claude/habillage-atelier`, `claude/j2-fiches`, `claude/j3-explorer`, `claude/j4-comptes`,
     `claude/kind-mendel-q030tv`, `claude/menu-mobile-17969051568409`,
     `claude/message-heure-appareil`, `claude/relecture-polarite`, `claude/tolerances-textes-site` ;
   - deux branches à regarder avant de supprimer : `claude/sweet-archimedes-vo5g22` (PR n° 12
     fusionnée ; trois commits ajoutés après, dont le correctif du menu, repris par la PR n° 13) et
     `claude/keen-allen-m3tliz` (un seul commit du 08/12/2026, une ancienne version du plan, jamais
     en PR) ;
   - `claude/charming-johnson-to7vf6` est la branche de travail de l'audit : à garder tant que la PR
     suivante n'est pas fusionnée ;
   - protéger `main` si voulu : aujourd'hui rien n'empêche un push direct.
6. **Sur un vrai téléphone** (non fait par l'audit, qui n'avait que Chromium) : l'accueil, Souder
   (étape, double appui, verrou), une image d'étape, `/explorer/msp1/`, une fiche, le plan des
   cavaliers, Composants, la connexion. Si possible aussi Safari, Firefox et un lecteur d'écran.
7. **Sur la première carte reçue** :
   - D9 : un cercle et un A, pas de K ; corps en verre ou en plastique noir ?
   - broche centrale du jack J2 dans le trou carré (au multimètre) ;
   - côté cathode de LED5 : pastille carrée, bord plat du cercle ;
   - brochage C B E de Q8 sur la fiche du lot acheté ;
   - ordre des broches du module OLED acheté, avant de l'enficher sur J13 ;
   - variante de D11 reçue (traversante ou CMS) ;
   - broche 1 des cavaliers : le plan de `/cavaliers/` la lit dans le modèle 3D, à comparer à la carte ;
   - diamètre des pattes d'une P6KE, si elle est envisagée (trous de 1,6 mm) ;
   - consommation en veille du DevKit à 38 broches (le « 9 à 15 mA » connu a été mesuré sur le
     modèle à 30 broches).
8. **`docs/captures/*.png`** : six captures du 08/12/2026 (1,9 Mo) qu'aucun document ne cite et qui
   montrent un site qui n'existe plus. Les supprimer est une décision d'Oliv.

## À trancher par Oliv

Chaque point dit les faits connus et l'endroit du dépôt. « Dépôt de la carte » veut dire
`n3_firmwires`, relu le 01/01/2027 (commit `079c145`). Le code entre parenthèses (CON-02, SOU-10…)
est celui de la trouvaille dans l'audit : le détail est dans
[`docs/rapports/audit-2026-12.md`](docs/rapports/audit-2026-12.md).

### A. Sécurité et alimentation

- **A1. La liste des pièces d'alimentation est-elle validée ?** (CON-02, SOC-15) Trois guides disent « validée par
  Oliv le 07/12/2026 » (`data/guides/n3pp.md`, `ffp5cs-230v.md`, `ffp5cs-12v.md`, page « À
  reprendre »). Le guide commun (section 8) et msp1 disent « à valider », comme le point
  `liste-pieces-alim` de `data/a-trancher.yml`. Le dépôt de la carte porte la même liste, marquée
  « à valider par Oliv », sans trace de validation. Conséquence visible : 94 fiches de pièces
  d'alimentation affichent « La liste ci-dessous est une proposition à valider. » sans liste
  dessous. La phrase du guide commun est dans un passage de sécurité : elle ne bouge pas sans Oliv.
- **A2. P6KE à la place de la 1.5KE (D8 et D12).** (CON-03) Le dépôt de la carte dit oui à un endroit
  (`COMMANDE.md`) et non à deux autres (« trop fin », « soudure de mauvaise qualité »). Le guide
  ffp5cs 12 V dit de ne pas la substituer. En attendant, `data/alternatives.yml` l'affiche « limite,
  en attente de décision ». À mesurer : le diamètre des pattes, pour des trous de 1,6 mm.
- **A3. Tension des condensateurs électrolytiques.** (CON-04) Le guide commun, le glossaire et les fiches
  disent « jamais une tension plus basse que celle écrite ». Les données de la carte admettent
  « ≥ 10 V » pour C11 (25 V posé) et C12 (16 V posé), sans raison écrite, alors que C2, sur le même
  fil que C11, porte « ≥ 16 V ». Les deux phrases s'affichent sur la même fiche. Quelle règle ?
- **A4. JP22 sur ffp5cs 230 V.** Il dépend de la tension du bloc 5 V en charge, pas encore mesurée
  (point `jp22-bloc-230v`). Seuil pour laisser JP22 ôté : 5,2 V (règle du dépôt de la carte) ou
  5,1 V (son essai n° 12) ? Méthode : bloc seul chargé à environ 1 A (dépôt de la carte) ou sur TP2
  avec quatre modules (guide, `ffp5cs-230v.md`, après le tableau des contrôles) ? Le plan des
  cavaliers dessine JP22 « à décider » sur ce profil.
- **A5. ffp5cs 230 V, ligne C9.** « USB branché en même temps : permis seulement si JP22 est sans
  cavalier » (`data/guides/ffp5cs-230v.md`, tableau des contrôles) peut se lire comme une
  permission. Faut-il la reformuler ? C'est un passage de sécurité.
- **A6. Ordre de mise sous tension du 12 V** (point `ordre-mise-sous-tension-12v`). Le chemin
  J26 → J36 → buck → J37 est confirmé par le dépôt de la carte : la marque « à vérifier sur le
  schéma » de `ffp5cs-12v.md` peut être levée. Seul « régler à 5,2 V avant de raccorder J37 » y est
  écrit ; le reste de l'ordre proposé par le guide reste à valider.
- **A7. ffp5cs, téléversement.** Le dépôt de la carte demande, à trois endroits, d'ôter JP1 pour
  téléverser par USB. Les guides n'en parlent pas ; la fiche R24 le signale. Faut-il l'écrire dans
  les guides, avec le rappel de remettre JP1 ?
- **A8. ffp5cs 12 V sur batterie : LED5 et chauffage J41.** LED5 est posée selon la décision en
  vigueur ; l'économie (environ 0,5 Wh par jour) est chiffrée, non décidée. Le dépôt de la carte
  dit « chauffage interdit sur batterie », mais rien n'a été trouvé dans le firmware qui le
  garantisse. Le guide n'en dit rien.
- **A9. Contrôle C7 sur ffp5cs 12 V.** (CON-16) Le texte commun du contrôle (« La source est une
  alimentation 5 V. Jamais un bloc 12 V… », `data/guides/commun.md`, section 7) s'affiche tel quel
  dans Souder pour un profil alimenté en 12 V par J26. Seul le tableau du guide du profil le
  précise. Aucune reformulation n'est proposée : c'est un texte de sécurité.
- **A10. Contrôle C8, TP3 = 0 V sur n3pp.** (CON-08) Le guide commun l'étiquette `[simulé]` pour msp1 et
  n3pp ; le guide n3pp dit « à vérifier : seuls les chiffres de msp1 sont simulés ». Le dépôt de la
  carte simule bien la coupure du rail pour « msp/n3pp ». Passer la ligne de n3pp en `[simulé]` ?
- **A11. « parké » au contrôle C8 du guide commun** (`data/guides/commun.md`, section 7) : coquille
  probable pour « parqué ». La même coquille a été corrigée dans msp1. Celle-ci est dans un passage
  de sécurité : la corriger demande l'accord d'Oliv, puis `node scripts/figer-securite.mjs`.
- **A12. Ordre de pose dans l'étape 1.** (SOU-10) Souder propose les diodes avant les résistances (ordre des
  données). Le guide, et le champ `poser_avant` des mêmes données, donnent les résistances d'abord
  (R57 avant D5 et D12, R13 avant D5 et D12, R40 avant D8). Quel ordre, et où corriger : ici, ou
  dans le dépôt de la carte puis réimport ?
- **A13. Carte terminée, contrôles C8 et C9.** (SOU-15) D'après l'audit : une fois toutes les cases
  cochées, Souder n'affiche aucun état « carte terminée » ; si le verrou se referme (case décochée,
  pose annulée), C8 et C9 déjà cochés restent cochés, grisés. Faut-il les décocher, ou écrire « à refaire » ?
- **A14. Points à ajouter à `data/a-trancher.yml`.** (CON-10) A2, A7, A8 et les vérifications sur la première
  carte n'y sont pas : aucun bandeau jaune ne les signale dans Souder. Les ajouter demande un texte
  « provisoire » pour chacun, à écrire par Oliv. Faut-il qu'un de ces points **ferme le verrou**
  (`bloque_mise_sous_tension: true`) ? Aucun ne le fait aujourd'hui.
- **A15. Liste des mots de sécurité.** (SOC-01) `scripts/figer-securite.mjs` (`MOTS_SECURITE`) est large exprès :
  589 passages sont figés, y compris des phrases qui ne sont pas des avertissements. Faut-il la
  resserrer ? Tant qu'elle est large, beaucoup de corrections de texte demandent de régénérer la
  référence.
- **A16. Affichage dans un cadre et HTTPS forcé.** (SOC-20) `deploy/.htaccess` interdit d'afficher le site dans
  un cadre (donc dans une page Moodle) : voulu ? Et il n'envoie pas l'en-tête `Strict-Transport-Security`
  (réglage lié à l'hébergement). Enfin, l'audit a montré que `blob:` ne sert à rien aujourd'hui dans
  la politique de sécurité (EXP-20) : le retirer resserrerait la règle, sans effet visible.

### B. Pièces et valeurs

- **B1. R39 en 1 % (ffp5cs 12 V).** (FIC-06) Les données disent « 18k ±1 % », sans « conseillé ». Le site ne
  dit plus « une résistance à 5 % marche aussi ». Mais aucun firmware ne lit cette mesure
  aujourd'hui. À regarder : les résistances en main ont-elles 4 bagues (5 %) ou 5 bagues (1 %) ?
- **B2. « Toutes à 4 bagues ».** (CON-16) Le guide commun (section 4) dit que les résistances sont « toutes à
  4 bagues ». Le même guide conseille plus bas une résistance à 1 %, « qui a cinq bagues », et les
  fiches montrent les bagues « en 1 % ». À accorder avec B1.
- **B3. Tension de charge de la batterie AGM : un seul chiffre.** (CON-08) Le site emploie 14,4 V (guide
  ffp5cs 12 V, sans étiquette), 14,5 V `[mesuré]` et 14,7 V `[estimé]` (fiches). Dans le dépôt de
  la carte, 14,5 V est la mesure d'Oliv du 17/10/2026 ; 14,7 V est le haut de la plage des
  fabricants ; 14,4 V n'y est jamais employé seul.
- **B4. Emplacements jamais posés : JP2, JP3, JP4, JP11, J35, A2.** (CON-13) Les faits sont connus : option
  microSD (J35 et ses quatre cavaliers) et second emplacement de DevKit (A2), posés sur aucun
  profil. Le guide commun écrit « Les cavaliers (JP1 à JP22) » et « barrettes de trois broches (JP1,
  JP5 à JP12) » : un élève cherchera JP2 à JP4. Faut-il une phrase pour les élèves, et laquelle ?
- **B5. D12 : trois rédactions du rôle.** (CON-14) msp1 : « une surtension brève ou une inversion
  résiduelle » ; n3pp : « une surtension brève » ; les deux ffp5cs ajoutent « Elle ne retient pas un
  12 V permanent. » Laquelle, partout ?
- **B6. D11 : variante traversante ou CMS.** (CON-14) n3pp et ffp5cs 12 V finissent par « [à vérifier : la
  variante achetée] », pas msp1. `data/alternatives.yml` cite la BAT43W en CMS comme alternative
  « correcte », alors que les guides disent de laisser les pastilles CMS vides. D'après le dépôt de
  la carte, l'achat prévu est la BAT85 traversante.
- **B7. Alternatives des résistances et condensateurs : règle de classement.** (FIC-13) La liste est coupée
  à cinq valeurs sans le dire ; une valeur au bord de la plage peut être classée « bonne » ; la
  série E6 propose 15, 68 ou 150 µF pour des électrolytiques (`lib/tolerances.mjs`). Quelle règle ?
- **B8. Étiquette de certaines alternatives.** La zener 1N4744A, les barrettes et les supports
  portent `[à vérifier]` dans `data/alternatives.yml` ; le dépôt de la carte a pourtant une source
  pour la zener et les barrettes. Les passer en `[estimé]` ?
- **B9. Page Composants : regroupement.** (FIC-08) Une même pièce physique tient sur plusieurs lignes
  (barrette 1×3 : quatre lignes selon la fonction) ; les trous de fixation M3 sont comptés « à se
  fournir ». Faut-il regrouper par pièce à acheter, et sortir les trous du total ?
- **B10. Étiquette `[calculé]`.** Elle est employée partout, mais absente de la légende du guide
  commun (section « Les étiquettes ») et du pied de page du site. La garder et l'ajouter aux
  légendes, ou la remplacer ?
- **B11. Noms de signaux** (GLO-08) (LDO_IN, VIN_RAW, VBAT_DIV, ADC_E_IN…). Les intitulés du glossaire
  viennent des fiches : à valider. Et faut-il lier ces noms au glossaire là où ils sont écrits en
  caractères de code (aujourd'hui non) ?
- **B12. Petits restes des données.** Le champ `plage_note` des données n'est affiché nulle part.
  Les pièces autres que résistances et condensateurs gardent le libellé brut des données
  (« Jack 5.5/2.1 »). Les champs `couleur` et `court` de `data/profils.yml` ne sont lus par aucune
  page. À afficher, à garder tels quels ou à retirer ?

### C. Textes des guides et du glossaire

- **C1. « J'ai reposé la languette »** dans les quatre guides de profil (étape des boîtiers
  TO-220) : coquille probable pour « posé ».
- **C2. C1 à C9 : contrôles ou condensateurs ?** (CON-16) Les mêmes noms désignent les deux. Le guide msp1
  écrit « C5 n'est pas posé » juste au-dessus de la ligne « C5. Cavaliers ». Écrire « le
  condensateur C5 » dans les tableaux des contrôles ?
- **C3. Vocabulaire des MOSFET** : « conduit / bloqué » partout ? Et des cavaliers : le glossaire
  distingue « sans cavalier (ôté) » et « parqué en 2-3 ». « Réservoir » ou « tampon » : le
  glossaire retient « réservoir ». À confirmer.
- **C4. Passages difficiles pour un élève** (CON-16) (aucun n'est un avertissement) : « Précise ou
  tolérante ? » du guide commun, d'un seul bloc ; « la marge du régulateur du DevKit tombe à… »
  (n3pp, ffp5cs) ; « le transistor du module relais est saturé au pire cas » (ffp5cs 230 V). Les
  déplacer en « Pour aller plus loin » ?
- **C5. Écarts de rédaction entre guides.** (CON-14) L'écart des supports du DevKit : msp1 dit « 25,4 mm
  ou 22,86 mm », les trois autres « 25,4 mm ». La mise en forme diffère aussi (titre ou gras pour
  « Q8 — BC337-40 », gras ou non pour « Cette pièce touche à l'alimentation »). Quelle version ?
- **C6. Guide msp1, étape 7.** Les phrases sur C14 et C2 portent encore une marque de relecture
  « corrigé par relecture » : à relire et à valider.
- **C7. Images et photos « à venir ».** 69 emplacements `[IMAGE …]`, `[PHOTO …]` ou
  `[À COMPLÉTER …]` s'affichent « à venir » (32 dans le guide commun, 8 à 11 par profil) : à
  fournir ou à retirer. La liste est dans la sortie de `npm run verifier`.
- **C8. Liens du glossaire : combien ?** (GLO-12) Sur certaines pages, un mot sur cinq est souligné, y
  compris dans les avertissements en gras (texte inchangé). Passer à « première occurrence
  seulement » par défaut ? Par ailleurs 53 formes déclarées ne produisent aucun lien (liste dans
  `npm run verifier`), et quelques exceptions (`sauf`) ont été ajoutées pour « réservoir »,
  « courant », « contrôle », « panneau » : à relire.
- **C9. Définitions de l'interface.** Les entrées du glossaire sur le mode Souder (lots, verrou,
  « Pas encore reçue ») ont été écrites d'après les guides : à relire sur l'écran réel.
- **C10. Olu et les textes de Souder.** Valider la pose « montre », les quatre phrases des petites
  bulles (`src/assets/js/souder.js`, `BULLES`) et les textes ajoutés par l'audit. Dans Souder : message du
  numéro de carte vide, bandeau du stockage, « Remettre à poser », ligne « En gris sur l'image et
  pas dans la liste ? ». Pour la connexion : « Ta connexion ForêtMap est terminée : reconnecte-toi
  pour envoyer ton avancement. », « Pas de réponse de ForêtMap : ton avancement reste ici et partira
  dès que possible. », les infobulles du témoin de synchronisation, le bouton « Réessayer » et le
  filtre « Profil » / « Tous » de la vue enseignant. Deux propositions ne sont pas appliquées :
  remplacer « L'heure est réglée : note ta prochaine étape… » par « … pose la pièce suivante… », et
  dire « Carte mise à jour depuis un autre appareil. » quand un état arrive d'ailleurs.
- **C11. Diffusion.** Licence du dépôt ; droits d'usage d'Olu et des photos avant toute diffusion
  hors du lycée ; audience de l'application Google utilisée pour la connexion.

### D. Interface

- **D1. Une entrée « Cavaliers » dans le menu ?** Les vues des cavaliers sont reliées depuis
  l'accueil, Imprimer, Souder et les fiches des cavaliers, pas depuis le menu (cinq entrées, déjà
  sur deux lignes sur téléphone).
- **D2. En-tête sur téléphone.** (TRA-12) L'audit a mesuré 168 px de haut sur un écran de 390 px de large, et 224 px avec
  le bouton de connexion. Sa proposition : masquer le sous-titre, raccourcir le bouton, mettre le menu
  sur une ligne.
- **D3. Accueil.** (TRA-11) Trois onglets (Souder, Imprimer, Explorer) pour cinq entrées de menu ; une ligne
  « Aussi : … » mène maintenant aux cavaliers, aux composants, aux fiches et au glossaire. Faut-il
  des onglets de plus ?
- **D4. Souder, bandeau des étapes sur téléphone.** (SOU-11) « Contrôles » et « À reprendre » sont hors de
  l'écran à droite (le bandeau défile, la puce courante revient en vue). Autre disposition ?
- **D5. Souder, numéro de carte.** (SOU-18) « 7 » et « 07 » sont deux cartes différentes. Faut-il les
  confondre ? Cela dépend du format des étiquettes et des QR.
- **D6. Souder, détails.** « Remettre à poser » existe par lot, pas par pièce ; le bandeau du
  stockage dit « navigation privée ? » même quand le stockage est plein ; la tuile d'une carte à
  peine commencée dit « 0/114 pièce posée » ; le paragraphe sur l'ordre de mise sous tension du
  12 V s'affiche une fois en tête d'étape. À garder ainsi ?
- **D7. Composants, détails.** Le stock se saisit par ligne et non par classe de tolérance ; une
  ligne complétée sort de « ce qui manque » ; le fichier CSV finit par une ligne « Liste faite
  pour » ; « R5 à R8 » ne porte de lien que sur R5 et R8.
- **D8. Habillage.** Chevron des blocs dépliables plus petit que le triangle d'origine ; bord des
  onglets de l'accueil ; couleur du navigateur fixe (vert) sur toutes les pages ; couleur de
  « polarisée » dans les fiches.
- **D9. Moteurs de recherche.** (TRA-16) Les 374 fiches peuvent être indexées. Voulu ?
- **D10. PDF.** (SOC-13, SOC-08) L'image de chaque étape arrive après ses cases, seule en haut d'une page presque
  vide : la mettre en tête de section, ou en paysage ? Netteté des images sur papier à juger à
  l'œil (réglages `LARGEUR_IMAGE` et `QUALITE_JPEG` de `scripts/pdf.py`). Les signes Ω, ≈ et ≥
  viennent d'une police de la machine qui construit : en fournir une ? Le glossaire en annexe des
  PDF : non fait, à décider.
- **D11. Licences et dépendances.** (SOC-20) Le paquet d'Alpine ne contient pas de texte de licence
  (`/licences.txt` le dit). `npm audit` signale 6 alertes, toutes dans la chaîne de construction
  (rien n'arrive dans le navigateur) ; la correction proposée par npm change la version épinglée
  d'Eleventy (3.1.8 → 3.2.0), donc demande de tout revérifier.
- **D12. Images non affichées.** Les images « polarité » (étapes 1, 4, 6, 7), « à reprendre » des
  étapes 2 à 8 et `carte-terminee` sont dans le dépôt mais sur aucune page. À montrer ou à ignorer.
- **D13. Vue enseignant.** Pas de remise à zéro d'une carte depuis cette page. À ajouter ?
- **D14. Synchronisation : deux écritures presque en même temps** (CPT-01). Depuis la fusion des
  états, un appareil en retard n'efface plus ce qu'un autre a envoyé. Il reste une fenêtre de
  quelques dixièmes de seconde, entre la lecture et l'écriture : si deux appareils écrivent dans
  cette fenêtre, le dernier écrit gagne. La fermer demande un changement **côté ForêtMap** : refuser
  une écriture quand l'état a changé depuis la lecture. Faut-il le demander ?
- **D15. Synchronisation : autres limites à connaître.** Un appareil qui n'a jamais vu la carte
  réunit son état et celui du serveur : une pièce retirée ailleurs peut y revenir. Seule la carte
  ouverte se synchronise. Un geste fait moins de 2 secondes avant de quitter le site part à la
  visite suivante. Un appareil dont l'heure avance de plus de 2 minutes reste refusé par ForêtMap.
  À accepter ainsi ?
- **D16. Bloc de connexion sur téléphone** (CPT-06). Quand il apparaît, la page descend de 56 px.
  Le placer ailleurs (voir D2) ?
- **D17. Explorer, choix de présentation.** Sur téléphone, la fiche de la pièce touchée reste sous
  la carte : l'étiquette dit maintenant l'essentiel (« C1 · 1000 µF / 16 V · étape 7 »), un bandeau
  résumé sous la carte n'est pas fait (EXP-03). Avec un filtre, les étiquettes se recouvrent
  (EXP-05). La molette zoome la carte au lieu de faire défiler la page (EXP-12). Le signe « ∩ » et
  le violet choisis pour les cavaliers. Une zone de toucher élargie autour des petites pièces n'est
  pas faite.

## À signaler à `n3_firmwires` (puis réimport ici)

Un réimport aujourd'hui ne changerait rien : les fichiers exportés par le dépôt de la carte sont
identiques à ceux importés (vérifié le 01/01/2027, commit `079c145`). `gsv.py` abrège
`hardware/n3-universal/tools/guide_soudure_visuels.py`.

- **D9** : retirer « repère K sérigraphié » de `orientation.marque`. L'empreinte porte un cercle
  côté cathode et la lettre A côté anode. → `gsv.py:150-152`. Tant que ce n'est pas corrigé,
  Souder affiche « repère K sérigraphié » juste au-dessus du bandeau jaune « Pas de K pour D9 ».
- **`role` par profil** : le champ reprend la description générique. Exemples : J12 sur msp1
  (« LDR déportée » au lieu du module d'humidité du sol), J15 et J16 sur msp1 (« Servo GROS »,
  « Servo PETITS »), JP20 sur msp1. Les rôles par profil existent déjà. → `gsv.py:301`,
  `generator/generate.py:943` (`ROLES`).
- **C2 sur msp1** : la note dit « 2,9 V avec 470 µF » ; la simulation donne 2,97 V (boost 5,1 V) et
  3,05 à 3,10 V (boost 5,2 V). → `generator/tolerances.py:190-191`, `achats/inventaire.py:265-266`.
- **Remarques périmées** de LED5 et de J2 (« à trancher avec le prompt 1 », « à confirmer par les
  guides ») : décidées le 08/12/2026. → `gsv.py:89-90`. Le site ne les affiche plus.
- **Titres d'étape** : l'étape 4 oublie LED5, l'étape 5 le jack, l'étape 6 Q11. → `gsv.py:82-84`.
- **J2** : `orientation.marque` est le texte des borniers ; la nomenclature dit « ouverture bord
  gauche ». → `gsv.py:161-162`.
- **Ordre des `lignes` de l'étape 1** : diodes avant résistances par effet du tri, contraire à
  `poser_avant` et au titre « Résistances et diodes » (voir A12). → `gsv.py:292` et `:315-320`.
- **C11 et C12** : condition « ≥ 10 V » sans raison écrite (voir A3). À aligner après la décision
  d'Oliv. → `generator/tolerances.py:179-181`.
- **R39** : deux tensions de référence (note : 14,5 V → ≈ 2,2 V ; description : 14,7 V → 2,24 V).
  À aligner après la décision B3. → `generator/tolerances.py:159`, `generator/generate.py:739`.
- **P6KE pour D8 et D12** : le dépôt se contredit (voir A2). Acceptée dans `COMMANDE.md:120-123` et
  `:141`, `achats/prix.py:59` et `:61`, `achats/catalogue.py:30-31` ; « trop fin » dans
  `generator/generate.py:788` ; « soudure de mauvaise qualité » dans `AUDIT-2026-08-28.md:535`.
  `README.md:667-669` parle encore de « TVS D8 P6KE18A ».
- **Résistances à 5 % ou à 1 %** : « stock actuel 1/4 W, 5 % » (`generator/tolerances.py:124`,
  `COULEURS_RESISTANCES.md:28`) contre un achat prévu en 1 % (`achats/prix.py:24-27`).
- **« Chauffage interdit sur batterie (firmware) »** (`README.md:539`, `achats/inventaire.py:198`
  et `:211`) : non retrouvé dans `ffp5cs/src` par recherche de mots-clés. À confirmer côté firmware.
- Mineur : `achats/inventaire.py:175` dit « carte HORS secteur » pour le téléversement, formule
  d'avant la rev 0.3 ; le fil de la branche 18 kΩ de JP12 s'appelle encore `VBAT_22K`
  (`generator/generate.py:740`).
- Après correction : `node scripts/importer-n3u.mjs ../n3_firmwires` (ajouter `--glb-seulement`
  pour ne refaire que les modèles 3D, ou `--accepter-etapes` quand seuls des champs ont été
  ajoutés aux `etapes.json` et que les guides n'ont pas à être relus).

**Retirés de cette liste le 01/01/2027** :

- `poser_avant` de R2 et de R31 : ce n'était pas un défaut. Le champ décrit la place des pièces
  (la voisine haute à moins de 3 mm), pas leur fonction. R2 est à 1,95 mm de JP5 et à 16,19 mm de JP6.
- « H5 : voulu ? » : oui. H5 a été supprimé de la carte en rev 0.3 ; il reste H1 à H4, H6 et H7.

## Reste ouvert (travail à faire, sans décision d'Oliv)

- Les étiquettes de preuve restent écrites entre crochets (« [estimé] ») dans Souder, Composants et
  la vue enseignant ; elles sont en pastille dans les guides, les fiches et le panneau de l'Explorer.
- Impression depuis le navigateur des pages Souder et Glossaire : filtres et barres encore visibles
  (relevé par le lot « habillage », non revérifié depuis).
- Ajouter un profil demande encore de toucher plusieurs fichiers à la main, dont les tests qui
  citent les profils par leur nom (voir [`docs/contribuer.md`](docs/contribuer.md)).
- `tests/comptes.test.mjs` garde son propre serveur de test (il sert aussi le site sous l'adresse
  publiée) ; les neuf autres fichiers de tests dans le navigateur passent par `tests/_outils.mjs`.
- Contrôles d'accessibilité automatiques (axe, Lighthouse) : derniers résultats du 09/12/2026,
  avant Composants, le glossaire et les cavaliers. À refaire.
- Rien n'a été essayé sur un vrai téléphone, sous Safari ou Firefox, avec un lecteur d'écran, ni
  contre le vrai ForêtMap : voir [`docs/rapports/audit-2026-12.md`](docs/rapports/audit-2026-12.md).

## Laissé de côté

- Images « polarité » (étapes 1, 4, 6, 7), « à reprendre » des étapes 2 à 8 et `carte-terminee` :
  versionnées dans `source/n3u/`, affichées nulle part, donc ni converties ni publiées (liste
  `IMAGES_CONVERTIES` de `eleventy.config.js`). `etape-1-a-reprendre` est affichée à la fin des
  guides de profil, `carte-terminee-dessus` sur les vues des cavaliers. Voir D12.
- Thème sombre « établi » : non demandé.
- `<aside class="olu">` garde son nom : le filtre `olus` en dépend. `habillage.js` lui pose
  `role="note"`. Les légendes des photos sont posées par JavaScript.

## Jalons

| Jalon | État |
|---|---|
| J0 Plan | ✅ PR n° 1, fusionnée le 08/12/2026 |
| J1 Souder + Imprimer | ✅ PR n° 2, fusionnée le 09/12/2026 |
| J2 Fiches pièces | ✅ PR n° 5, fusionnée le 09/12/2026 |
| J3 Explorer | ✅ PR n° 6, fusionnée le 09/12/2026 |
| Habillage « atelier n³ » | ✅ PR n° 7, fusionnée le 09/12/2026 |
| J4 Comptes (ForêtMap) | ✅ PR n° 8, fusionnée le 09/12/2026 ; côté ForêtMap : à confirmer par Oliv |
| Tolérances, Composants, alternatives, glossaire | ✅ PR n° 9 à 16, fusionnées le 10/12/2026 |
| Message « régler l'heure » | ✅ PR n° 17, fusionnée le 27/12/2026 |
| Audit de décembre 2026 | ✅ première partie : PR n° 18, fusionnée le 01/01/2027 ; suite (Explorer, comptes, import, documentation) : PR suivante |
| J5 Recette et ouverture | après les essais à l'établi, sur un vrai téléphone et sur une vraie carte |
