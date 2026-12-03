# Projet : MVP Guichet-Emplois

Référence pour Claude Code. Mis à jour le 2026-12-03 (page Méthode, étape 12 abandonnée). Le plan détaillé (avec les scores RICE) est dans le Claude Doc « Plan MVP Guichet-Emplois ».

## But

Montrer pour quelles tâches automatisables les employeurs canadiens embauchent encore, et comment ce besoin évolue, à partir des offres du Guichet-Emplois (données ouvertes, Licence du gouvernement ouvert – Canada). La vitrine est en lecture seule. Le code doit rester simple et lisible : Gabriel est débutant et doit pouvoir expliquer chaque étape.

## Architecture (hybride)

1. `pipeline/download.py` (Mac) : liste les fichiers via l'API CKAN (`package_show`, id `ea639e28-c0fc-48bf-b5dd-b8899bd43072`) et télécharge ceux qui manquent dans `data/raw/`. Ne jamais deviner les URL : les noms de fichiers sont irréguliers.
2. Conversion d'un mois : UTF-8, 18 colonnes utiles, format compressé (environ 2 Mo par mois).
3. DuckDB local : toutes les offres. Recharger un mois remplace ce mois en entier (idempotent). La base `data/market.duckdb` est recréable à tout moment : `schema.sql` utilise `IF NOT EXISTS` et ne modifie jamais une table existante. Pour changer le schéma, on supprime `data/market.duckdb` et on relance `python pipeline/load.py`.
4. SQL dans DuckDB : agrégats mois × CNP × province, puis les scores.
5. Supabase : seulement les résultats (métiers et scores, comptes mensuels, exemples d'intitulés, historique des chargements), publiés par `pipeline/publish.py` (voir « Publication dans Supabase »).
6. Frontend : `src/lib/data/occupations.ts` lit Supabase (voir « Couche de données de l'app »). Les fonctions de l'ancienne app gardent leurs signatures et leurs données factices.

`data/` et `*.duckdb` ne sont jamais commités. Développer sur 3 mois, puis lancer tout l'historique une fois les tests au vert.

## Les données

- 46 mois, de janvier 2023 à octobre 2026, soit 92 ressources dans l'API (EN et FR ; le fichier FR d'avril 2026 n'a pas d'URL). Ce sont **les mêmes offres** dans les deux langues : on ne charge **que l'anglais**.
- Format : **tabulations, en UTF-16**, malgré l'extension `.csv`. Une valeur manquante s'écrit `NA` (parfois `*No data`). Il y a 64 colonnes en 2023 et 65 depuis 2026 (ajout de `Official Language`).
- **Exception, juin à septembre 2024** : de vrais CSV (virgules), 63 colonnes, **sans** `WIC Job Location Snapshot ID`. Encodage : UTF-8 en juin et septembre, **Windows-1252** en juillet et août. Le chargement doit détecter le format de chaque mois, et le dédoublonnage ne peut pas s'appuyer sur l'identifiant pour ces 4 mois.
- Un fichier = les offres **publiées pour la première fois ce mois-là**. `WIC Job Location Snapshot ID` est unique, et aucun identifiant ne se répète d'un mois à l'autre.
- Volumes : de 50 000 à 110 000 offres par mois, soit de 2,5 à 3,5 millions au total.
- Colonnes utiles : `WIC Job Location Snapshot ID`, `Job Title`, `Original Job Title` (vide à 56 %), `NOC21 Code` (vide à moins de 3 %), `First Posting Date`, `Vacancy Count`, `NAICS`, `External Indicator`, `Province/Territory`, `City`, `Economic  Region` (avec 2 espaces), `Employment Type`, `Employment Term Telework`, `Salary Per`, `Salary Minimum`, `Salary Maximum`.
- `NAICS` est présent pour 100 % des offres directes (`External Indicator` = 0) et absent pour 100 % des offres des sites partenaires (= 1, de 57 à 70 % du total). Le filtre par secteur ne porte donc que sur les offres directes. On n'invente jamais un secteur.
- `Salary Minimum` et `Salary Maximum` mélangent les unités (heure, année, mois, semaine, jour) : il faut toujours les convertir en taux horaire avec `Salary Per` avant de comparer ou de calculer une médiane.
- Il n'y a ni employeur, ni taille d'entreprise, ni description de poste. On parle « d'employeurs canadiens », jamais de « PME ».
- **Republications** : 32 % des offres ont la même clé de contenu qu'une offre publiée de 1 à 60 jours plus tôt (règle ci-dessous, mesurée sur les 46 mois). On les **marque** sans les supprimer, et on calcule les scores avec et sans elles. L'ancien chiffre de 11 % suivait une définition plus étroite : les contenus distincts d'octobre déjà vus en septembre, sans `Salary Per` et sans les republications du même mois.

## Base DuckDB (étape 3)

`python pipeline/load.py` remplit `data/market.duckdb` (environ 220 Mo, 40 s pour les 46 mois). Fichiers SQL dans `pipeline/sql/` : `schema.sql`, `macros.sql`, `republications.sql`, `report.sql`.

- **Table `postings`** (une ligne par offre, 3 895 879 lignes) : `month`, `posting_id` (NULL de juin à septembre 2024), `job_title`, `original_job_title`, `noc21_code` (texte), `first_posting_date` (DATE), `vacancy_count` (INTEGER), `naics`, `is_external` (BOOLEAN), `province`, `city`, `economic_region`, `employment_type`, `telework`, `salary_per`, `salary_min` et `salary_max` (DOUBLE, bruts : la conversion en taux horaire se fait à l'étape 5), `content_key`, `source_format`. Les « NA » et « *No data » deviennent NULL.
- **Table `load_runs`** : un chargement réussi par ligne (mois, date, lignes, format, durée).
- **Chargement d'un mois** : format détecté (`tsv_utf16`, `csv_utf8` ou `csv_cp1252`, ce dernier converti en UTF-8 par Python), puis, dans une transaction, suppression du mois et insertion. Le mois est annulé (ROLLBACK) si l'un de ces contrôles échoue : date illisible (formats `%Y/%m/%d` et `%Y-%m-%d` seulement), date hors du mois du fichier, échec de `TRY_CAST` sur `vacancy_count`, `salary_min` ou `salary_max`, `External Indicator` différent de 0 et 1, `posting_id` en double dans le mois, ou nombre de lignes insérées différent du nombre de lignes du fichier.
- **Clé de contenu** : md5 de `job_title`, `original_job_title`, `noc21_code`, `city`, `province`, `salary_min`, `salary_max` et `salary_per`, après normalisation (minuscules, accents retirés, espaces réduits). Macro `content_key` dans `macros.sql`.
- **Règle des republications** (vue `postings_flagged`) : `is_republication` est vrai si une offre au même `content_key` a une `first_posting_date` de 1 à 60 jours plus tôt (fonction de fenêtre). `previous_posting_date` donne la date de cette offre. Une offre identique publiée le même jour est un **doublon exact** : elle n'est pas marquée, et elle est comptée à part dans le rapport. Janvier 2023, le premier mois, est sous-estimé (15 %), puisqu'il n'a pas de mois précédent.
- **Points connus** :
  - Environ 30 intitulés par mois (0,03 %) ont des accents abîmés dès la source (« QuÃ©bÃ©cois »), surtout dans `original_job_title`. On les laisse tels quels.
  - De juin à septembre 2024 (les CSV), il y a 2 fois moins de doublons exacts que les mois voisins (environ 3 300 contre 6 500), pour un volume comparable.
- **À prendre en compte à l'étape 5** (avant de calculer les scores) :
  1. **Octobre 2024, une anomalie de flux** : 46 400 offres « English editor » (CNP 51110), publiées le même jour (17 octobre) par un même site partenaire. Elles expliquent le pic du mois (151 826 offres contre environ 105 000 pour ses voisins) et ses 53 080 doublons exacts. Il faut les traiter comme une anomalie de flux, pas comme une vraie demande.
  2. **Le volume est divisé par 2 à partir de 2025** (de 100 000 à 110 000 offres par mois en 2023-2024, à 40 000 à 60 000 en 2025-2026). On compare donc des **parts** (la part des offres d'un métier), jamais des volumes bruts.
  3. **`original_job_title` est vide pour 100 % des offres directes** (il n'est rempli que pour les sites partenaires). L'empreinte de contenu est donc grossière partout : ces offres ont 37 % de republications, contre 27 % pour les offres des sites partenaires qui ont un `original_job_title`.

## Indice d'automatisabilité (étape 4)

`python pipeline/reference.py` télécharge 2 fichiers d'**OaSIS 2025 v1.0** (EDSC, CKAN `10ce43bd-fb58-4969-806b-4bffebc87bec`, Licence du gouvernement ouvert – Canada) dans `data/reference/` : *Work Activities* et *Work Context* (point-virgule, UTF-8 avec BOM, CRLF ; la colonne du code s'appelle `Code OaSIS` dans le premier et `OaSIS Code - Final` dans le second). Ensuite, `python pipeline/automation.py` crée `oasis_profiles` (900 profils), `noc_names`, `occupation_zscores` et `occupations` (516 codes), puis affiche le rapport. Le calcul est dans `pipeline/sql/automation_index.sql`.

- **`noc_names`** : le nom vient du mois TSV le plus récent du Guichet-Emplois (496 codes, `name_source = 'job_bank'`, un seul nom par code et des noms identiques de 2023 à 2026). Les 20 autres codes OaSIS prennent le libellé du sous-profil « .00 », ou du plus petit sous-profil quand il n'y a pas de « .00 » (43203, 72604, 73311) : `name_source = 'oasis'`. `teer` est le 2ᵉ chiffre du code (0 et 1 : gestion ou université, 2 : collège, 3 : formation professionnelle, 4 : secondaire, 5 : aucune), `broad_category` le 1ᵉʳ.
- **La grille** : on vise l'automatisation par le logiciel et l'IA (des tâches de bureau répétitives), pas par les robots, en s'inspirant de l'indice de tâches routinières d'Autor et Acemoglu. Pour chaque code, on fait la moyenne de ses sous-profils, puis on calcule les z-scores sur les 516 codes OaSIS, **sans pondération par les offres** (chaque code compte pour 1).

  | Groupe | Colonnes OaSIS (sens) | Sens du groupe |
  |---|---|---|
  | RC, routinier cognitif | Processing Information (+), Documenting and Recording Information (+), Tasks Repetition (+), Freedom to Make Decisions (−), Structured vs Unstruct. Work (−) | un travail de bureau répétitif et encadré, que le logiciel sait reprendre |
  | NR, non routinier | Thinking Creatively, Assisting and Caring for Others, Establishing and Maintaining Interpersonal Relationships, Making Decisions (+) | créativité, soin, relations et décisions : ce qui protège du logiciel |
  | MA, manuel | Performing Physical Activities, Handling and Manipulating Objects (+) | un travail physique, qu'un logiciel ne remplace pas |

  Indice = RC − 0,5 × NR − 0,5 × MA, puis `percent_rank()` de 0 à 100. *Automation (Degree of Automation)* décrit l'automatisation déjà présente dans le poste : elle est affichée, mais pas dans l'indice.
- **Couverture** : 99,18 % des offres de l'historique ont un indice (99,98 % de celles qui ont un code CNP). Les seuls codes absents d'OaSIS sont des « codes » à 2 chiffres (11 à 15, 829 offres) : ce sont des groupes, pas des métiers.
- **Résultat** : en tête, Data entry clerks, Court clerks, Court reporters, Health information management, Legal et Medical administrative assistants, Accounting clerks, Receptionists, Payroll administrators. En queue, chefs pompiers, gardiens d'enfants en milieu familial, plombiers, peintres et artistes.
- **Robustesse** (corrélation de Spearman avec l'indice) : RC seul 0,835 ; RC − NR − MA (poids de 1) 0,965 ; RC − NR (sans le manuel) 0,594.
  - Le test « RC seul » vérifie la double prise en compte de la décision (*Freedom to Make Decisions* en − dans RC, *Making Decisions* en + dans NR, qui est soustrait).
  - L'indice ne dépend **pas des poids** (0,965), mais il dépend du **choix d'exclure l'automatisation physique** : sans MA, des métiers physiques et répétitifs montent fortement (les ouvriers en élevage passent du centile 15 au centile 83). C'est voulu, et c'est à écrire sur la page Méthode.
- **Cas discutables** (on ne retouche jamais les notes à la main) :
  - *Computer systems developers and programmers* (centile 97) : ils sont classés haut parce qu'ils traitent beaucoup d'information et sont sédentaires, pas parce que leur travail est répétitif. C'est défendable : la littérature les dit très exposés à l'IA générative.
  - *Air traffic controllers* (96) et *Railway traffic controllers* (96, 8 offres en 12 mois) : un travail encadré par des règles strictes, peu relationnel et sédentaire.
  - *Cashiers* (97) et *Casino workers* (97) : leur travail est répétitif et peu libre, mais ils traitent peu d'information. Ils sont écartés par la condition d'entrée.
  - Les codes 951xx *Labourers in processing* (centiles 82 à 91) : même profil répétitif et contraint, avec un NR très bas. Ils sont écartés par la condition d'entrée.
  - **Des ex æquo** : les notes OaSIS sont entières (de 1 à 5), donc beaucoup de codes ont les mêmes z-scores (les 6 codes 951xx ont un profil identique).
- **Condition d'entrée dans la vitrine** : `is_information_work` = grande catégorie 1 de la CNP (« Affaires, finance et administration ») **ou** une moyenne de z(Processing Information) et z(Documenting and Recording Information) supérieure à 0 (267 codes). Une moyenne seule ne suffisait pas : les notes entières d'OaSIS écartaient de justesse les réceptionnistes (−0,23) et les employés de soutien de bureau (−0,11), soit 12 000 offres en 12 mois. On s'appuie donc sur la classification officielle plutôt que d'ajuster le seuil.
- **Seuil de la vitrine (choisi par Gabriel à l'étape 5) : option C**, soit centile ≥ 75, **au moins 200 offres uniques sur 12 mois** et `is_information_work`. Cela donne 50 métiers et 14,0 % des offres uniques de 2025-11 à 2026-10, Data entry clerks compris (290 offres). Les options écartées, recalculées sur les offres uniques :
  - option A : centile ≥ 75 et `is_information_work`, soit 88 métiers et 14,7 % des offres (13,4 % sur toutes les offres à l'étape 4) ;
  - option B : centile ≥ 80, au moins 500 offres et `is_information_work`, soit 32 métiers et 12,1 % des offres. Elle écarte le métier n° 1 (Data entry clerks).
  - Le minimum de 200 offres fiabilise la Dynamique d'**un** métier (environ 30 offres par trimestre). Il écarte 38 métiers de A (0,7 % des offres), dont des métiers forts à l'indice qui sortent **faute de volume** : *Health information management* (centile 99,4, 69 offres), *Court reporters, medical transcriptionists* (99,6, 58 offres) et *Computer systems developers and programmers* (97, 164 offres). Les cas discutables *Air traffic controllers* (36 offres) et *Railway traffic controllers* (7) sortent aussi.
- **Groupes de la comparaison (étape 5)**. Elle porte sur la part d'un **groupe**, qui additionne les offres de tous ses métiers : on n'y applique **pas** le minimum de 200 offres.
  - groupe automatisable : la règle A (centile ≥ 75 et `is_information_work`, 88 métiers) ;
  - groupe témoin : centile < 50, de la même FEER qu'au moins un métier du groupe automatisable, sans minimum d'offres ;
  - en contrôle, la même comparaison avec le minimum de 200 offres dans les 2 groupes. Avec ce minimum, la FEER 4 n'a que 11 témoins ;
  - l'effet de dose (la régression métier par métier) garde le minimum de 200 offres.
- **À recouper** : l'étude de Statistique Canada sur l'exposition des professions à l'IA (par code CNP). Ne pas la télécharger par script : www150.statcan.gc.ca bloque les clients automatiques. Gabriel la récupérera à la main.

## Les scores (étape 5, par code CNP, de 0 à 100 en rang centile)

`python pipeline/scores.py` (après `load.py` et `automation.py`) lance `score_weights.sql`, `scores.sql`, `robustness.sql` et `control_group.sql`, puis affiche les requêtes de `scores_report.sql` (2 à 3 s). Tables : `score_weights`, `score_periods`, `occupation_metrics`, `overall_scores`, `occupation_scores` (une ligne par code et par version), `score_robustness`, `control_groups`, `control_group_shares`, `control_group_monthly`, `dose_effect`.

- **Deux versions des offres**. La version principale, `unique`, est la vue `unique_postings` (`unique_postings.sql`) : on retire les republications et on ne garde qu'une offre par doublon exact (même `content_key`, même `first_posting_date`). Elle garde 61 à 73 % des offres selon l'année (2,54 millions sur 3,90). La version de contrôle, `all`, contient toutes les offres. Les « English editor » du 17 octobre 2024 passent de 46 400 à **196** offres, et non à 1 : ce sont 98 lieux × 2 intitulés d'origine, et la clé contient la ville. On les garde sans règle spéciale (99,6 % de l'anomalie est retirée, et ces offres sont hors des fenêtres de 12 mois).
- **Les fenêtres** (`score_periods`) sont calculées à partir du mois le plus récent, jamais écrites en dur. Avec 2026-10 : 12 derniers mois = 2025-11 à 2026-10 ; 12 mois précédents = 2024-11 à 2025-10 ; 3 derniers mois = 2026-08 à 2026-10 ; mêmes 3 mois un an plus tôt = 2025-08 à 2025-10. On compare toujours des **parts** (offres du métier ÷ offres du Canada sur la même période).
- **Le salaire horaire** (macros `hourly_wage_raw` et `hourly_wage` dans `macros.sql`). On prend le milieu de la fourchette, ou `salary_min` seul. Conversion sur 37,5 h par semaine et 1 950 h par an : Hour tel quel, Day ÷ 7,5, Week ÷ 37,5, Bi-weekly ÷ 75, Month × 12 ÷ 1 950, Year ÷ 1 950. Une unité absente donne NULL : les 1 379 montants sans unité sont écartés, et 30,7 % des offres n'ont pas de salaire. Les valeurs hors de **15 à 200 $/h** deviennent NULL, soit 2,0 % des salaires de l'historique, et 1,03 % puis 1,02 % sur les 2 fenêtres de 12 mois (des parts comparables). Points connus :
  - beaucoup de taux horaires sont étiquetés « Week » (47 % de cette unité sous 15 $/h) ou « Bi-weekly » (42 %), par exemple « 20 par semaine » : la borne basse les écarte, **sans correction** ;
  - la borne écarte aussi environ 13 000 vrais salaires de 2023 (salaire minimum à 14 $ en Saskatchewan jusqu'en octobre 2023) et les salaires au pourboire (par exemple 12,90 $ au Québec). C'est sans effet sur la Tension, qui ne compare que 2024-11 à 2026-10.
- **Demande** : la part des offres du Canada sur les 12 derniers mois.
- **Dynamique** : `dynamic_ratio` = part sur les 3 derniers mois ÷ part sur les mêmes 3 mois un an plus tôt. Il est NULL sous 30 offres sur l'une des 2 périodes. Comparer les mêmes mois neutralise la saisonnalité.
- **Tension** : la variation du salaire horaire médian, **calculée par unité de `salary_per`** (l'heure avec l'heure, l'année avec l'année), puis moyennée avec comme poids le nombre de salaires de la période précédente. Seules comptent les unités avec au moins 30 salaires dans chacune des 2 périodes. Une médiane globale mélangeait les unités : *Financial advisors* passait à +17,0 % (au lieu de +7,6 % par unité) parce que les offres « à l'heure », mieux payées, avaient doublé, et *Software developers* à +13,3 % (au lieu de +4,4 %) à cause d'un lot de 293 offres « au mois ». `wage_median_12m` (la médiane globale) reste affichée.
- **Automatisabilité** : le rang centile de `automation_index` (étape 4), classé comme les 3 autres. L'écart avec `automation_percentile` (le centile parmi les 516 codes, qui sert au seuil de la vitrine) va de −1,7 à +0,9 point dans la vitrine.
- **Rang centile** : `percent_rank() × 100`, par version, parmi les seuls métiers notés (au moins 200 offres uniques en 12 mois : 296 métiers en `unique`, 313 en `all`). Il met des unités différentes (une part, un ratio, des %) sur la même échelle de 0 à 100, et un métier extrême ne reçoit que 100.
- **Score général** : la moyenne pondérée des 4 scores, avec les poids de la table `score_weights` (macro `weighted_score`). **Il n'est calculé que si les 4 scores existent**. Sinon, `overall_score` est NULL : le métier est « non classé » et `unranked_reason` en donne la raison. Un score absent ne fait jamais monter un métier. Dans la vitrine, 2 métiers sont non classés, faute de Dynamique : *Survey interviewers and statistical clerks* (14110) et *Customer services representatives – financial* (64400).
- **Les poids** (choisis par Gabriel) : 25 % chacun (`equal`, le jeu principal). Pour le test de sensibilité : `automation_40` (20, 20, 20, 40) et `demand_dynamic` (35, 35, 10, 20).
- **Robustesse** (Spearman sur les métiers classés, puis sur la vitrine, avec le nombre de métiers restés dans le top 20) : `automation_40` 0,917 / 0,982 (19 sur 20 dans la vitrine) ; `demand_dynamic` 0,892 / 0,819 (13 sur 20) ; versions `unique` contre `all` 0,941 / 0,854 (16 sur 20). Toutes les corrélations sont ≥ 0,8. Le top 20 de la vitrine dépend surtout du poids donné à la Demande et à la Dynamique.
- **Résultat** (vitrine, version `unique`) : en tête, *Software developers and programmers* (77,7), *Business management consulting* (73,8), *Financial auditors and accountants* (69,1), *Receptionists* (69,0), *Procurement agents* (67,4). Seuls 8 des 50 métiers de la vitrine ont une part en hausse (ratio > 1).
- **Cas notés** (on ne retouche pas les données) :
  - *Survey interviewers and statistical clerks* (14110) : l'embauche du **Recensement de 2026** (de 147 à 225 offres uniques par mois de janvier à mai 2026, 45 en juin, contre moins de 10 avant ; corrigé à l'étape 9, l'ancien texte disait « de 166 à 225, de janvier à juin »). Elle gonfle sa Demande et sa Tension, et il n'a pas de Dynamique (moins de 30 offres de 2026-08 à 2026-10). Il est non classé, et **sa fiche devra le signaler**.
  - **Les pics d'octobre 2025, venus des sites partenaires**. *Financial advisors* a 240 offres en octobre, contre environ 95 les autres mois (234 de partenaires), soit un ratio de 0,37. *Pharmacy technicians* a 178 offres, contre environ 33 (175 de partenaires), soit un ratio de 0,47. Octobre 2025 n'a **pas** de pic général (environ 38 800 offres uniques, contre 38 000 à 41 000 pour ses voisins). Avec une clé sans la ville, les ratios ne passent qu'à 0,45 et 0,64 : la plupart de ces offres ont des contenus différents. Comme cette variante change peu le classement (Spearman de 0,971), elle n'est pas gardée.
  - **Octobre 2026, une 2ᵉ anomalie de flux** : environ 2 970 offres « inside sales representative » (64100, centile 51,5), publiées les 9 et 15 octobre par un site partenaire dans environ 725 villes. Elles gonflent d'environ 2,5 % le total des 3 derniers mois : tous les ratios baissent un peu, mais les rangs ne bougent pas. En revanche, elles font chuter les parts des 2 groupes en octobre 2026.
  - L'effet de composition des salaires : voir Tension.
  - **Business management consulting (11201), un intitulé mal classé à la source** (trouvé à l'étape 11d) : 1 912 de ses 3 241 offres uniques des 12 derniers mois (59 %) sont des « Testing, adjusting and balancing (TAB) technician for heating, ventilating and air conditioning (HVAC) », publiées par des sites partenaires chaque mois depuis 2023 (de 111 à 204 par mois, dans environ 75 villes ; 800 en 2023, 2 196 en 2024, 2 071 en 2025, 1 633 en 2026). C'est un métier technique du bâtiment, pas du conseil en gestion : le code CNP vient très probablement d'une erreur de classement du site partenaire. Il gonfle la Demande de 11201 (score de 89) et donc son score général (73,8, 2ᵉ de la vitrine). On ne retouche pas les données ; le rapport le signale par un astérisque. **À décider par Gabriel** : une note sur la fiche (`notes.ts`) et, éventuellement, une règle d'exclusion documentée.
- Garde-fous : le minimum de volume, le test de sensibilité aux poids et les 2 versions des offres. Pas de « Saturation » ni de « Gap outil » (ils ne sont pas mesurables).

## Comparaison avec le groupe témoin (étape 5)

Groupes définis dans la section « Groupes de la comparaison » (étape 4). La part de chaque groupe dans les offres du Canada, de janvier à octobre chaque année, en offres uniques et sans minimum :

| | 2023 | 2024 | 2025 | 2026 | Évolution |
|---|---|---|---|---|---|
| Automatisables (88 métiers) | 16,1 % | 17,6 % | 17,2 % | 14,2 % | −11,7 % |
| Témoin (247 métiers) | 43,5 % | 44,5 % | 45,1 % | 46,6 % | +7,2 % |

- **Par FEER** : l'écart se retrouve en FEER 2 (−20 % contre +4 %), en FEER 3 (−23 % contre +15 %) et en FEER 4 (−3 % contre +39 %). **Exception en FEER 1** : les deux groupes baissent, et le témoin baisse plus (−7 % contre −14 %). La FEER 0 ne compte qu'un métier automatisable.
- **Les contrôles ne changent pas la conclusion** : avec le minimum de 200 offres, −10,5 % contre +7,5 % ; sur toutes les offres, −16,8 % contre +8,4 %.
- **Une pente, pas une cassure** : par mois, la part des automatisables baisse régulièrement depuis novembre 2025 (de 17,9 % à 12,9 % en 2026-09). De 2023 à 2025, elle montait.
- **Par flux** (`control_group_monthly`, part à l'intérieur de chaque flux) : la baisse se voit dans les 2 flux, ce n'est donc pas qu'un artefact de la source. Dans les **offres directes**, la part des automatisables passe de 12,9 % (2025-01) à environ 8 % (2026-09), avec un témoin stable autour de 59-60 %. Dans les offres des **sites partenaires**, elle passe de 20,5 % à 16,3 %, avec un témoin de 37 à 42 %. Attention : les automatisables pèsent 2 fois plus chez les partenaires, et la part des partenaires est passée de 73 % à 61 %. Une partie de la baisse du total est donc **mécanique** : il faut lire les flux séparément.
- **Effet de dose** (métiers notés, pente de ln(`dynamic_ratio`) sur `automation_percentile`) : quand le centile augmente de 10 points, le ratio de Dynamique est associé à une variation de −1,6 % (t = −2,21, R² = 1,7 %). Sans la grande catégorie 1 (affaires, finance, administration), la variation n'est plus que de −0,5 % (t = −0,62), ce qui n'est pas significatif. L'effet vient donc surtout des métiers de bureau de la catégorie 1 : il peut refléter l'automatisation, mais aussi un ralentissement propre à ce secteur.
- **Conclusion prudente** : depuis fin 2025, la baisse de la part des offres des métiers automatisables est **associée** à leur automatisabilité, de façon nette dans les offres directes. Mais l'effet de dose est faible et tient surtout à la catégorie 1, et aucune période d'avant ChatGPT ne permet de comparer.

## Publication dans Supabase (étape 6)

Seuls les agrégats partent en ligne. Le schéma est dans `supabase/migrations/`, la seule source de vérité, collée à la main dans l'éditeur SQL de Supabase : `0001_publication.sql` (étape 6), puis `0002_provinces_secteurs.sql` (étape 9a). Une migration en ligne n'est jamais modifiée : on en ajoute une nouvelle. Le projet est dans la région `us-east-1` (Virginie) : les données sont ouvertes et anonymes, on le garde pour le MVP.

- **14 tables `mi_`** dans le schéma `public` (le seul exposé par l'API, sans configuration) :

  | Table | Une ligne = | Lignes | Pour |
  |---|---|---|---|
  | `mi_occupations` | un métier (nom, FEER, indice, centile, `is_information_work`, `is_showcase` de la version `unique`) | 516 | liste, fiche |
  | `mi_occupation_scores` | un métier × une version (mesures, 4 scores, score général, `unranked_reason`) | 1 032 | liste, fiche |
  | `mi_occupation_monthly` | un métier × un mois, **même à 0 offre** (offres et parts des 2 versions ; salaire horaire médian et `n_wages` en `unique`) | 23 736 | courbe de la fiche |
  | `mi_occupation_titles` | un des 5 `job_title` les plus fréquents sur 12 mois (offres uniques) | 2 503 | exemples de la fiche |
  | `mi_occupation_provinces` | un métier × une province, offres uniques sur 12 mois (0002) | 4 684 | fiche |
  | `mi_occupation_sectors` | un métier × un secteur SCIAN, offres **directes** uniques sur 12 mois (0002) | 4 617 | fiche |
  | `mi_group_shares_yearly` | groupe × année × FEER (`feer` = 'toutes' pour le total) | 192 | Méthode |
  | `mi_group_shares_monthly` | mois × flux | 66 | Méthode |
  | `mi_score_weights`, `mi_score_robustness`, `mi_dose_effect`, `mi_score_periods` | comme dans DuckDB (fenêtres en mois inclus) | 3, 6, 4, 4 | Méthode |
  | `mi_load_runs` | un chargement | 51 | Sources |
  | `mi_publication` | la publication (date, premier et dernier mois, offres analysées) | 1 | Sources |

- **Ce qui reste sur le Mac** : les 3,9 millions d'offres, `original_job_title`, les villes et le détail mensuel des provinces (environ 220 Mo, près de la moitié du plan gratuit de 500 Mo, et l'app n'en a pas besoin). Le découpage mensuel par province (148 374 lignes) n'est pas publié pour le MVP : la fiche n'a besoin que du cumul sur 12 mois (étape 9a).
- **Clés étrangères** : `mi_occupation_scores`, `mi_occupation_monthly` et `mi_occupation_titles` font référence à `mi_occupations` (l'app peut faire la jointure en un appel).
- **RLS** activée sur chaque table, avec une seule règle, « lecture publique » (`SELECT` pour `anon` et `authenticated`). Les droits d'écriture de ces 2 rôles sont retirés : seul le script, connecté avec le mot de passe de la base, écrit. Vérifié : la clé anon lit les 516 métiers, et un `INSERT` renvoie `permission denied`.
- **Publication** : `python pipeline/publish.py --dry-run` (CSV dans `data/publish/`, sans connexion), puis `python pipeline/publish.py`, avec `SUPABASE_DB_URL` (l'URI du *Session pooler*) définie dans le terminal par `read -s "SUPABASE_DB_URL?URI Supabase : " && export SUPABASE_DB_URL`. Tout se fait dans **une transaction** (extension postgres de DuckDB, `ATTACH … (TYPE postgres)`) : DELETE puis INSERT des 14 tables, relecture des comptes en ligne, puis COMMIT seulement s'ils sont égaux aux comptes locaux, sinon ROLLBACK. Publier 2 fois donne les mêmes comptes (28 114 lignes à l'étape 6, 37 415 depuis l'étape 9a).
- **Point connu** : les `job_title` mélangent majuscules et minuscules dès la source (« census enumerator », « Telephone survey clerk ») ; on ne les retouche pas, et l'app pourra les mettre en forme à l'affichage.

## Couche de données de l'app (étape 8)

- **Pas de bibliothèque** : un `fetch` vers l'API REST de Supabase (PostgREST), qui transforme chaque table en adresse web. `GET /rest/v1/mi_occupation_scores?select=…&version=eq.unique&is_showcase=eq.true&order=overall_score.desc.nullslast` équivaut à `SELECT … WHERE version = 'unique' AND is_showcase ORDER BY overall_score DESC NULLS LAST`. `select=…,mi_occupations(…)` fait la jointure par la clé étrangère.
- **Fonctions** (toutes en version `unique`) : `getOccupations()` (la vitrine, ou les 296 métiers notés avec `showcaseOnly: false`), `getOccupation(code)` (scores, 46 mois, 5 intitulés ; 3 requêtes en parallèle ; `null` si le code n'est pas fait de 2 à 5 chiffres ou n'existe pas), `getMethodology()` et `getPublication()` (le dernier chargement de chaque mois : 51 chargements pour 46 mois).
- **Pourquoi de nouvelles fonctions** plutôt que les signatures de l'ancienne app : un métier n'a ni « département », ni « marché cible », ni « signaux ». Les faire entrer dans le type `Opportunity` aurait demandé d'inventer des valeurs.
- **`dynamic_change_pct`** = (`dynamic_ratio` − 1) × 100 : le seul calcul ajouté, fait dans `src/lib/data` comme le veut la règle d'architecture.
- **Clés** : `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`, sans préfixe `NEXT_PUBLIC_` : elles restent sur le serveur. La clé publishable lit tout et n'écrit rien (vérifié : 401 `permission denied`). Seule l'origine de l'URL est gardée : une URL copiée avec `/rest/v1/` fonctionne aussi.
- **Cache** : chaque réponse est gardée 1 heure (`revalidate: 3600`), puisque les données changent une fois par mois. Une réponse de 1 000 lignes ou plus (la limite de Supabase) lève une erreur plutôt que d'afficher des données tronquées.
- **Tests** : `npm test` (fonctions pures de `transform.ts`) et `pipeline/tests/test_app_columns.py` (chaque colonne de `columns.ts` existe dans la migration). Vérifié en direct : 50 métiers dans la vitrine, dont 14110 et 64400 non classés, 296 notés, le même top 5 qu'à l'étape 5.
- **Feature flag** `NEXT_PUBLIC_MVP_MODE=1` (`src/lib/flags.ts`) : retire 4 entrées du menu et les 2 boutons du dashboard, et `/reports/*` et `/settings` répondent 404 (un `layout.tsx` dans chaque dossier). Depuis l'étape 9b, l'entrée « Opportunités » est remplacée par « Métiers » (`/occupations`), et `/opportunities` répond 404 en mode MVP ; à l'inverse, `/occupations` répond 404 sans le flag. Depuis l'étape 10, la page Sources affiche en mode MVP la version Guichet-Emplois, et l'entrée « Méthode » (`/methodology`, 404 sans le flag) est ajoutée. Depuis l'étape 11b, le tableau de bord (`/`) affiche lui aussi la version MVP.

## Provinces et secteurs de la fiche (étape 9a)

- **Vues** (`publish.sql`) : `recent_12m_postings` (offres uniques de la fenêtre `recent_12m`, codes de `occupations`), puis `publish_mi_occupation_provinces` et `publish_mi_occupation_sectors` (un `count(*)` par métier et par province ou secteur). Même fenêtre et mêmes offres que les intitulés : les chiffres de la fiche concordent.
- **Contrôles** (2025-11 à 2026-10) : aucune province vide ; le secteur est présent pour 100 % des offres directes et 0 % des partenaires. La somme des provinces d'un métier = `n_postings_12m` (testé) ; la somme de ses secteurs = ses offres directes (testé). Au total, 433 635 offres par province et 163 790 par secteur (37,8 %). Les 5 383 offres manquantes sont celles sans code CNP utilisable.
- **Affichage** : les parts par secteur sont calculées sur les **offres directes** seulement (`n_direct_postings`), et la fiche doit le dire. Les parts sont calculées dans `transform.ts` (`toBreakdown`, testé).
- **Cas noté** : *Survey interviewers and statistical clerks* (14110) a 509 offres en Saskatchewan (50 % de ses 1 009 offres ; corrigé à l'étape 9c, la 9a disait 60 %), dans 497 villes, et 99 % sont des « census enumerator » : Statistique Canada publie une offre par localité pour le Recensement 2026. C'est un effet de la façon de publier, pas une demande concentrée en Saskatchewan. Son secteur principal est l'administration publique (492 offres directes sur 505).

## Liste des métiers (étape 9b)

- **Page serveur** `src/app/occupations/page.tsx` : elle appelle `getOccupations()` et n'affiche que ce qu'elle reçoit (tri, scores et `dynamic_change_pct` sont calculés dans `src/lib/data`). La clé Supabase ne quitte jamais le serveur.
- **Colonnes** : rang (seulement pour les métiers classés), nom, code CNP et FEER, score général (pastille verte ≥ 60, orange ≥ 40, rouge en dessous, comme l'ancienne app), les 4 sous-scores, les offres uniques sur 12 mois et l'« Évolution sur 1 an » = `dynamic_change_pct` (la part des 3 derniers mois comparée aux mêmes 3 mois un an plus tôt). Les noms des métiers restent en anglais, comme dans les données.
- **Tri** (ajouté à l'étape 11b) : un clic sur un en-tête de colonne trie par cette colonne (du plus haut au plus bas), un 2ᵉ clic inverse l'ordre ; la colonne active est en noir avec une flèche. Le tri passe par l'adresse (`?tri=evolution&ordre=asc`, sans JavaScript) et se fait dans `sortOccupations` (testée) : le rang (#) reste celui du score général, les métiers sans valeur restent en bas, une adresse invalide revient au tri par défaut.
- **Pas de filtre ni de recherche** au MVP, ni de bouton « tous les métiers notés » (noté dans NOTES.md pour après).
- **Vérifié** (captures Playwright, 1440 × 900) : 50 lignes, en tête *Software developers and programmers* (78), *Business management consulting* (74), *Financial auditors and accountants* (69), *Receptionists* (69), *Procurement agents* (67), comme à l'étape 5 ; 14110 et 64400 en fin de liste, « Non classé ». 40 des 48 métiers classés ont une évolution négative et 8 une évolution positive (comme à l'étape 5).

## Fiche d'un métier (étape 9c)

- **Page serveur** `src/app/occupations/[code]/page.tsx`, découpée en `ScoreCards`, `MonthlyShareChart` (composant client : Recharts dessine dans le navigateur), `BreakdownCard` (provinces, secteurs). Un code qui n'est pas fait de 2 à 5 chiffres, ou qui n'existe pas, donne une 404.
- **Contenu** : le score général (ou « Non classé » et sa raison), les 4 sous-scores avec leur mesure brute (part des offres, évolution de la part, variation du salaire médian, centile de l'indice), la **part** mensuelle sur les 46 mois (pas le volume, divisé par 2 depuis 2025), les 6 premières provinces et les 6 premiers secteurs (puis « + N autres »), et les 5 intitulés les plus fréquents (première lettre mise en majuscule à l'affichage).
- **Notes de lecture** (`src/lib/data/notes.ts`, une par code, toutes vérifiées dans les données) : 14110 (Recensement 2026), 11102 et 32124 (pics d'octobre 2025 venus des partenaires, ratios de 0,37 et 0,47).
- **Seuil de 30 offres pour une répartition** (le même que pour la Dynamique et la Tension) : en dessous, pas de % mais « trop peu d'offres ». Il touche les secteurs, qui ne portent que sur les offres directes. Dans la vitrine, la part d'offres directes va de 0 % à 95 % (médiane 23 %), et 3 métiers ont moins de 30 offres directes sur 12 mois : *Court clerks* (14103, 1 seule), *Post-secondary teaching and research assistants* (41201, 27) et *Water and waste treatment plant operators* (92101, 28). Pour *Software developers* (21232), les secteurs reposent sur 232 offres directes sur 2 000.
- **Vérifié** (captures Playwright, 1440 × 900) : les fiches 21232, 14110 et 14103, le clic depuis la liste, et les 404 de 99999 et « abc ».

## Pages Sources et Méthode (étape 10)

- **Sources** (mode MVP) : les 2 sources (Guichet-Emplois et OaSIS 2025, EDSC) avec le lien du jeu de données et la licence ; la phrase d'attribution exigée par la Licence du gouvernement ouvert – Canada (« Contient des informations visées par… ») ; la date de publication, la période (46 mois) et les offres analysées (3 895 879, dont 2 538 709 uniques) ; le dernier chargement de chaque mois. Données : `getPublication()`.
- **Méthode** `/methodology` : 6 sections (données, indice, scores et poids, robustesse, groupe témoin, limites et aide de l'IA). **Règle** : le texte décrit des règles (seuils, formule) ; tous les **résultats** viennent de Supabase (`getMethodology()`, `getPublication()`), pour que la page ne contredise jamais les données après une nouvelle publication. Les résultats des étapes 4 et 5 qui ne sont pas publiés (couverture de 99,18 %, Spearman de 0,965 de l'indice) ne sont donc pas affichés.
- **Comparaison** : `toGroupComparison` (testée) garde la variante principale (offres uniques, sans minimum, toutes FEER) et calcule l'évolution entre la première et la dernière année. Vérifié : −11,7 % pour le groupe automatisable, +7,2 % pour le témoin, effet de dose de −1,6 % (t = −2,21) puis −0,5 % (t = −0,62) sans la catégorie 1, comme à l'étape 5.
- **Explications pour un lecteur non technique** (après l'étape 11) : chaque score répond à une question (« les employeurs en cherchent-ils beaucoup ? »…), le rang centile est illustré par un exemple, la section 4 explique comment lire Spearman et le top 20 et en tire la leçon (l'ordre d'ensemble tient, le rang exact est une indication), et la section 5 explique le rôle du groupe témoin, puis présente les 2 tests (les 2 groupes, puis métier par métier). La phrase sur l'effet de dose dépend de |t| ≥ 2 et le résumé de la robustesse vient de `summarizeRobustness` (testée) : aucun résultat écrit en dur.
- **Pas encore affichés** (pour après le MVP) : les parts par mois et par flux (`mi_group_shares_monthly`) et le détail par FEER, déjà publiés.
- **Point technique** : un texte JSX qui contient `&apos;` perdait l'espace qui le précède (« <b>associée</b>à »). Corrigé avec `{' '}` et vérifié dans le HTML de toutes les pages du MVP (règle ajoutée à CLAUDE.md).

## Familles de tâches (étape 11a)

- **Règle (choisie par Gabriel, option B)** : la famille d'un métier de la vitrine est sa **sous-grande catégorie de la CNP** (les 2 premiers chiffres du code), comme à l'étape 4 où l'on s'appuie sur la classification officielle. Une catégorie qui compte moins de 3 métiers de la vitrine va dans « Autres métiers ». Chaque famille est ensuite **décrite** par les 3 activités OaSIS (sur 39) où ses métiers se distinguent le plus : la moyenne, sur ses métiers, des z-scores de chaque activité calculés sur les 516 codes. « Autres » n'a pas d'activités : c'est un groupe hétérogène.
- **Options écartées** : (A) la tâche dominante de chaque métier donnait des familles absurdes (*Software developers* et *Financial managers* dans « Saisie et tenue de dossiers », parce qu'ils consignent beaucoup d'information) ; (C) un regroupement automatique (clustering) demandait de nommer les groupes à la main et changeait dès qu'un métier entre ou sort.
- **Calcul** : `pipeline/families.py` charge les 39 activités au format long (`oasis_activities`, `UNPIVOT`), puis `pipeline/sql/families.sql` crée `family_labels`, `activity_labels` (libellés français), `activity_zscores`, `occupation_families` et `task_families`. La Dynamique d'une famille suit la règle d'un métier (sa part sur 3 mois ÷ sa part un an plus tôt, NULL sous 30 offres). Un écart-type nul donne un z NULL (et non NaN, que DuckDB trierait en tête) : le défaut a été trouvé par un test.
- **Résultat** (vitrine, 2026-10) : 8 familles, **toutes en baisse** sur un an (ratio de 0,68 à 0,86).

  | Famille | Métiers | Offres 12 mois | Ratio | En baisse | Activités caractéristiques |
  |---|---|---|---|---|---|
  | Soutien administratif et logistique (14) | 10 | 15 743 | 0,78 | 9 | consignation d'information, traitement de l'information, planification |
  | Professionnels de la finance et des affaires (11) | 6 | 11 925 | 0,71 | 5 | analyse de données, évaluation de la conformité, recherche d'information |
  | Adjoints administratifs et logistique (13) | 5 | 9 381 | 0,74 | 4 | traitement de l'information, consignation d'information, coordination |
  | Administration et finance spécialisées (12) | 5 | 7 309 | 0,72 | 5 | échanges entre collègues, recrutement, consignation d'information |
  | Professionnels des sciences et de l'informatique (21) | 6 | 5 127 | 0,85 | 5 | créativité, traitement de l'information, mise à jour des connaissances |
  | Techniciens des sciences et du génie (22) | 3 | 2 382 | 0,74 | 2 | instructions techniques, estimation de quantités et de coûts, traitement de l'information |
  | Professionnels du droit, de l'enseignement et des services publics (41) | 4 | 1 715 | 0,86 | 2 | explication d'information, consignation d'information, échanges entre collègues |
  | Autres métiers | 11 | 7 736 | 0,68 | 8 | — |
- **Publication** : migration `0003_familles.sql`, tables `mi_task_families` (8 lignes) et `mi_occupation_families` (50 lignes) ; lecture par `getTaskFamilies()`.

## Gabarit et tableau de bord (étape 11b)

- **Gabarit** (`src/lib/data/families-text.ts`, validé par Gabriel, 7 tests) : 3 phrases par famille. (1) Le poids : métiers, offres en 12 mois, part des offres du Canada, et « le quart de la vitrine » (ou le cinquième, le tiers, la moitié) si la famille pèse au moins 20 % de la vitrine. (2) L'évolution : « la famille pèse X % de moins (ou de plus) dans les offres », les métiers qui reculent, et les métiers en hausse nommés s'il y en a 1 ou 2 (sinon leur nombre, ou « aucun ne progresse »). (3) Les tâches typiques selon OaSIS (sans article), ou, pour « Autres », l'absence de tâches communes. Les phrases décrivent des faits, jamais des causes.
- **Une période par comparaison** : une 1ʳᵉ version mettait côte à côte « les familles reculent en un an » et « le témoin progresse de 7,2 % » (de 2023 à 2026). Corrigé : le constat compare les 2 groupes sur la même période (de 2023 à 2026 : −11,7 % contre +7,2 %).
- **Faits marquants** : les 8 familles reculent (de −14 % à −32 %) ; *Software developers and programmers* (+18 %) est le seul métier en hausse de la famille informatique ; le soutien administratif représente le quart des offres de la vitrine.
- **Ce qu'on ne conclut pas** : la cause (pas de période avant ChatGPT), l'avenir des métiers, ni le sens de la hausse des salaires affichés (inséparable de l'inflation sans source externe).
- **Tableau de bord MVP** (`getOverview()`, 5 requêtes en parallèle) : une vue d'ensemble **fixe, sans défilement**, qui renvoie vers les détails. Revu 3 fois avec Gabriel (trop chargé, pas assez clair, puis réorganisé). Il contient : un titre et un sous-titre simples (« Métiers automatisables au Canada ») ; 4 KPI rédigés en clair (offres analysées, métiers suivis, « 8 sur 48 en hausse sur 1 an, les 40 autres reculent », part des offres 14,2 %) ; le résultat principal en **base 100** (la part des offres des 2 groupes divisée par celle de 2023 : automatisables 100 → 109 → 107 → 88, témoin 100 → 102 → 104 → 107 ; segments droits, puisqu'il n'y a que 4 points annuels) ; les familles en bref (poids et évolution sur 1 an ; un clic ouvre la famille dans une carte centrale, fond flouté, `/?famille=14`, sans JavaScript côté navigateur) ; à droite, « Constat » (−11,7 % contre +7,2 %, « Une association n'est pas une preuve de cause. Voir la méthode »), 4 liens et la date des données. Pas de tendance sur 7 jours : les données sont mensuelles.
- **Page Familles** (`/families`, entrée « Familles » du menu) : les 8 familles en cartes (4 chiffres, phrases du gabarit, métiers cliquables, ancre `#famille-14`), puis les 5 plus fortes hausses et baisses de la part des offres sur 1 an.
- **Retirés en cours de route** : le radar (étiquettes illisibles), le graphique mensuel des 2 groupes (2 courbes presque plates), les phrases d'ensemble et les derniers chargements (sur la page Sources).
- **Cohérence visuelle** : un seul en-tête de page (`src/components/PageHeader.tsx` : une carte, un liseré vert, les mêmes marges) sur le tableau de bord, Métiers, Familles, Sources et Méthode, et le même espacement entre les cartes (`gap-2`, 8 px, comme sous les barres de navigation) ; vérifié par mesure sur les 6 pages (fiche comprise) : toutes les cartes ont 24 px de marge intérieure et des coins de 24 px, 8 px les séparent (comme sous les barres de navigation), et la dernière carte s'arrête à 24 px du bas de l'écran. La fiche d'un métier utilise le même en-tête, avec ses badges à droite.
- **Flèches précédent / suivant** de la barre du haut (`HistoryArrows`) : ← revient à la page précédente (la liste triée depuis une fiche, le tableau de bord depuis une famille ouverte) ; sans historique (lien ouvert directement), elle remonte d'un niveau (`parentPath`, testée : une fiche → la liste des Métiers, une page → le tableau de bord). → revient en avant après un retour. Grisées quand il n'y a rien avant ou après (API Navigation du navigateur). Elles remplacent le bouton « Retour » de la fiche. Tous les titres de cartes ont le même style (`CardTitle` : 16 px gras, sous-titre gris 12 px), au lieu de 5 styles différents (dont les petites capitales grises de la Méthode et de la fiche).
- **Les cas documentés sont signalés** : les 2 plus fortes baisses (*Financial advisors* −63 %, *Pharmacy technicians* −53 %) sont gonflées par le pic d'octobre 2025 venu des partenaires. On ne les retire pas ; elles portent un astérisque (« * Chiffre à nuancer, expliqué sur la fiche du métier »), d'après `notes.ts`.
- **Couleurs** : une baisse s'affiche en brique doux (`#A8584F`) plutôt qu'en rouge vif, une hausse dans le vert de l'app ; les barres de poids sont en bleu-gris neutre, pour ne pas les confondre avec une hausse. Les couleurs des variations sont communes à toute l'app (`UP`, `DOWN` et `changeColor` dans `src/components/occupations/display.ts`).

## Grille de lecture (étape 11c)

- **But** : dire au visiteur, dès l'ouverture, ce que l'app analyse, ce qu'on trouve sur chaque page, comment lire un score et ce que l'app ne permet pas de dire. Le tableau de bord ne change pas.
- **Fonctionnement** : un seul composant client, `src/components/ReadingGuide.tsx`, affiché dans l'en-tête (`TopHeader`) en mode MVP. À la première visite, il s'ouvre et enregistre la clé `mi-guide-vu` dans le `localStorage` du navigateur ; ensuite, le bouton « ? » le rouvre. Fermeture : croix, fond, Échap ou l'un des 2 liens (« Explorer les métiers », « Voir la méthode complète »). « Pour aller plus loin » est un `<details>` natif, replié.
- **Texte** : validé par Gabriel, à partir de sa version et du brouillon de l'organisateur, corrigé là où celui-ci affirmait plus que les données (« où les employeurs peinent à recruter » retiré ; « ne tient pas compte des salaires » faux, puisque la Tension les utilise). Les seuls chiffres (offres uniques, période, métiers de la vitrine) viennent de `getGuideFacts()` (`occupations.ts`), appelée par `src/app/layout.tsx` en mode MVP ; elle renvoie null si Supabase ne répond pas, et la grille s'affiche alors sans chiffres.
- **Vérifié** avec Playwright et Chrome (1440×900) : ouverture à la 1ʳᵉ visite, pas de retour au rechargement, réouverture par « ? », Échap, lien vers `/occupations` ; le pied reste visible quand « Pour aller plus loin » est déplié.

## Rapport « insights » (étape 11d)

- **But** : un rapport de conclusions court (environ 3 pages A4), pour un recruteur et un consultant, qui donne l'information sans jamais dire au lecteur quoi faire. Conception : `docs/superpowers/specs/2026-12-03-rapport-insights-design.md` ; plan : `docs/superpowers/plans/2026-12-03-rapport-insights.md`.
- **Une édition datée et figée** : `python pipeline/report.py --edition 2026-12` (après `scores.py` et `families.py`) relit les tables déjà calculées (`pipeline/sql/report_edition.sql`) et écrit `src/lib/data/report-edition.json`, **commité** (des agrégats seulement, du même niveau que ceux publiés dans Supabase). Le fichier a ses clés triées : relancer le script sur les mêmes données donne le même fichier, octet pour octet (testé).
- **Réglages** (`report.py`) : `TREND_START = "2025-11"` (le début de la pente observée à l'étape 5) ; `ANOMALY_MONTHS = ["2026-10"]` (le lot « inside sales representative »), exclu des comparaisons de niveau ; `MIN_WAGES = 30` (pas de salaire médian sous 30 salaires).
- **Chiffres de l'édition de décembre 2026** : −11,7 % contre +7,2 % (2023 → 2026) ; dans le flux « tous », 10 baisses sur 10 mois depuis 2025-11 ; part moyenne des automatisables de janvier-mars 2025 à juillet-septembre 2026 : offres directes 12,0 % → 8,1 %, partenaires 20,2 % → 16,4 %, tous 18,1 % → 13,1 % ; part des offres venues des partenaires 73,8 % → 60,6 % ; vitrine : 48 classés, 8 en hausse, 40 en baisse, médiane de la variation des salaires +3,3 % ; 8 familles toutes en baisse (de −13,8 % à −31,8 %) ; effet de dose −1,6 % (t = −2,21), puis −0,5 % (t = −0,62) sans la catégorie 1.
- **Repères par famille** : offres uniques des 12 derniers mois, les 3 provinces qui concentrent le plus d'offres, les 3 intitulés les plus fréquents (en minuscules, pour réunir les variantes de casse) et le salaire horaire médian affiché (macro `hourly_wage`).
- **Une 2ᵉ édition** : relancer les scripts du pipeline, puis `report.py --edition AAAA-MM`, `npm test` (les affirmations du texte sont vérifiées contre le fichier) et relire le texte.
- **Le texte** (`src/lib/data/report-text.ts`, 27 tests dans `report-text.test.mjs`) : `buildReport` rédige le titre, « L'essentiel » (5 lignes), les 5 insights (titre-phrase, chiffre clé, « Concrètement », « Limite »), les repères, la note sur les salaires, « Ce que ces données ne disent pas » et les notes de bas de page. Chaque titre est une affirmation vérifiée par `checkClaims` (7 règles : `gap_opposite`, `declines_most_months`, `lower_in_both_flows`, `accelerating`, `most_falling`, `few_rising`, `dose_modest`) ; si l'une est fausse, `buildReport` lève une erreur et la page ne s'affiche pas. Un test interdit les consignes et les causes (« recommand… », « il faut », « à cause de »…) hors de « Ce que ces données ne disent pas ». Les cas documentés (`notes.ts`) portent un astérisque ; l'intitulé mal classé de 11201 porte une croix (`TITLE_NOTES`). « Gros volume » : au moins 1 000 offres en 12 mois (`HIGH_VOLUME`).
- **La page** `/rapport` (mode MVP seulement, entrée « Rapport » du menu après « Familles ») : `src/app/rapport/page.tsx` et `src/components/report/` (`ReportInsight`, `ReportCharts` en SVG dessiné sur le serveur, sans Recharts, pour l'impression ; `ReportReperes` ; `ReportPrintButton`). Données : `getInsightsReport()` (`src/lib/data/report.ts`), qui importe le fichier d'édition. « Télécharger en PDF » ouvre l'impression du navigateur : A4 (`@page` dans `globals.css`), menu et barre du haut masqués par des variantes `print:` (aucun changement à l'écran), cartes jamais coupées sauf le tableau des repères. Le PDF fait 4 pages.
- **Vérifié** : captures 1440×900 avant et après, comparées pixel par pixel hors du menu : contenu identique sur Métiers, Familles, Sources et Méthode ; tableau de bord et fiche : seulement le bruit des animations Recharts (2 à 35 pixels entre 2 captures identiques ; la fiche « avant » était prise pendant l'animation de sa courbe). Sans le flag : `/rapport` répond 404 et le menu n'a pas l'entrée. `tsconfig.json` a `allowImportingTsExtensions` : un fichier de `src/lib/data` chargé par `node --test` peut importer un autre `.ts` avec son extension.

## Comment conclure

On compare à un groupe témoin, on teste un effet de dose et on vérifie la robustesse. On écrit « associé à », jamais « causé par ». Les limites à afficher :
- aucune période avant ChatGPT ;
- un biais lié aux travailleurs étrangers temporaires (règles modifiées en 2024) ;
- aucune mesure de la taille des entreprises.

## Frontend

Rien n'est supprimé. Les pages Rapports, Profil, Mes Documents et Aide, et les fenêtres de collecte et de rapport, sont masquées par un *feature flag*, puis rebranchées après le MVP. Une opportunité devient un métier ou une famille de tâches. La fiche réutilise ses 4 cases de score. La page Sources affiche les sources, la licence et l'historique des chargements, et la page Méthode explique le classement (étape 10).

## Les étapes (1 étape = 1 branche = 1 PR de moins de 400 lignes)

0. ✅ Explorer les données.
1. ✅ Fondation du pipeline et `explore.py` (Gabriel).
2. ✅ Collecte (Gabriel).
3. ✅ DuckDB et dédoublonnage, avec des tests (Gabriel pour le SQL).
4. ✅ Référentiels CNP et OaSIS, et indice d'automatisabilité.
5. ✅ Les 4 scores, le score général, le test de sensibilité et la comparaison avec le groupe témoin (Gabriel pour le SQL).
6. ✅ Schéma Supabase et publication des résultats.
7. ✅ CI : lint, build et pytest (`.github/workflows/ci.yml`, 2 jobs en parallèle, à chaque PR vers `main` et à chaque push sur `main` ; Node 24 et Python 3.9 comme le Mac, Python sur Ubuntu 24.04 car `ubuntu-latest` (26.04) n'a plus 3.9 ; lint avec `--max-warnings=0` ; aucun secret).
8. ✅ Couche de données Supabase et feature flag (`src/lib/data/occupations.ts`, `src/lib/flags.ts`).
9. ✅ Liste et fiche : 9a ✅ provinces et secteurs publiés (migration 0002, tables `mi_occupation_provinces` et `mi_occupation_sectors`) ; 9b ✅ la liste `/occupations` (les 50 métiers de la vitrine par score général, les 4 sous-scores, les offres sur 12 mois et l'évolution de la part sur un an ; les 2 non classés en fin de liste) et l'entrée « Métiers » du menu ; 9c ✅ la fiche `/occupations/[code]`. L'étape est découpée en 3 PR pour rester sous 400 lignes.
10. ✅ Pages Sources et Méthode (`MvpSources`, `/methodology`).
11. ✅ Familles de tâches et conclusions (gabarit, sans IA) : 11a familles calculées et publiées (migration 0003) ; 11b gabarit des phrases et tableau de bord MVP (une seule PR, au lieu de 11b et 11c : hybride, la mise en page de l'ancien tableau de bord avec les vraies données ; l'ancien est gardé sans le flag et marqué par le tag Git `tableau-de-bord-v0`).
    - 11d ✅ Rapport « insights » : PR 1 fichier d'édition (`pipeline/report.py`) ; PR 2 le texte et la page `/rapport`.
12. ❌ IA pour les intitulés ambigus : abandonnée le 2026-12-03 (le code CNP couvre plus de 97 % des offres, et les textes de l'app viennent d'un gabarit testé).
13. 🔴 Mise en ligne sur Vercel (Gabriel).
14. README, CV, LinkedIn.
