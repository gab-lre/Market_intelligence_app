# Projet : MVP Guichet-Emplois

Référence pour Claude Code. Mis à jour le 2026-11-29. Le plan détaillé (avec les scores RICE) est dans le Claude Doc « Plan MVP Guichet-Emplois ».

## But

Montrer pour quelles tâches automatisables les employeurs canadiens embauchent encore, et comment ce besoin évolue, à partir des offres du Guichet-Emplois (données ouvertes, Licence du gouvernement ouvert – Canada). La vitrine est en lecture seule. Le code doit rester simple et lisible : Gabriel est débutant et doit pouvoir expliquer chaque étape.

## Architecture (hybride)

1. `pipeline/download.py` (Mac) : liste les fichiers via l'API CKAN (`package_show`, id `ea639e28-c0fc-48bf-b5dd-b8899bd43072`) et télécharge ceux qui manquent dans `data/raw/`. Ne jamais deviner les URL : les noms de fichiers sont irréguliers.
2. Conversion d'un mois : UTF-8, 18 colonnes utiles, format compressé (environ 2 Mo par mois).
3. DuckDB local : toutes les offres. Recharger un mois remplace ce mois en entier (idempotent). La base `data/market.duckdb` est recréable à tout moment : `schema.sql` utilise `IF NOT EXISTS` et ne modifie jamais une table existante. Pour changer le schéma, on supprime `data/market.duckdb` et on relance `python pipeline/load.py`.
4. SQL dans DuckDB : agrégats mois × CNP × province, puis les scores.
5. Supabase : seulement les résultats (métiers et scores, comptes mensuels, exemples d'intitulés, historique des chargements).
6. Frontend : `src/lib/data/index.ts` lit Supabase, avec les mêmes signatures qu'aujourd'hui.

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
- **Seuil de la vitrine (le seuil final sera fixé à l'étape 5)**. Les parts sont calculées sur les 12 derniers mois :
  - option A : centile ≥ 75 et `is_information_work`, soit 88 métiers et 13,4 % des offres ;
  - option B : centile ≥ 80, au moins 500 offres en 12 mois et `is_information_work`, soit 36 métiers et 11,3 % des offres. Le seuil de 500 offres écarte le métier n° 1 (Data entry clerks, 338 offres) : on en tiendra compte à l'étape 5.
  - Le **groupe témoin** : les métiers sous le centile 50, de même catégorie FEER (au moins 26 métiers par FEER qui a des métiers dans la vitrine).
- **À recouper** : l'étude de Statistique Canada sur l'exposition des professions à l'IA (par code CNP). Ne pas la télécharger par script : www150.statcan.gc.ca bloque les clients automatiques. Gabriel la récupérera à la main.

## Les scores (par code CNP, de 0 à 100 en rang centile)

- **Demande** : la part des offres du Canada que représente ce métier sur les 12 derniers mois.
- **Dynamique** : la part sur les 3 derniers mois, comparée aux mêmes 3 mois de l'année précédente. Cela neutralise la saisonnalité et la taille du métier.
- **Tension** : l'évolution sur un an du salaire horaire médian proposé.
- **Automatisabilité** : un indice de tâches routinières tiré des activités de travail d'OaSIS (`occupations.automation_percentile`, voir l'étape 4), à recouper avec l'étude de Statistique Canada sur l'exposition à l'IA.
- **Score général** : la moyenne pondérée des 4 (poids affichés sur la page Méthode).
- Garde-fous : un seuil minimal de volume et un test de sensibilité aux poids. Pas de « Saturation » ni de « Gap outil » (ils ne sont pas mesurables).

On traite les 497 codes CNP. Seuls les codes au-dessus d'un seuil d'automatisabilité vont dans la vitrine, après relecture par Gabriel. Les autres servent de groupe témoin.

## Comment conclure

On compare à un groupe témoin, on teste un effet de dose et on vérifie la robustesse. On écrit « associé à », jamais « causé par ». Les limites à afficher :
- aucune période avant ChatGPT ;
- un biais lié aux travailleurs étrangers temporaires (règles modifiées en 2024) ;
- aucune mesure de la taille des entreprises.

## Frontend

Rien n'est supprimé. Les pages Rapports, Profil, Mes Documents et Aide, et les fenêtres de collecte et de rapport, sont masquées par un *feature flag*, puis rebranchées après le MVP. Une opportunité devient un métier ou une famille de tâches. La fiche réutilise ses 4 cases de score. La page Sources affiche l'historique des chargements. La page Méthode est à créer.

## Les étapes (1 étape = 1 branche = 1 PR de moins de 400 lignes)

0. ✅ Explorer les données.
1. ✅ Fondation du pipeline et `explore.py` (Gabriel).
2. ✅ Collecte (Gabriel).
3. ✅ DuckDB et dédoublonnage, avec des tests (Gabriel pour le SQL).
4. ✅ Référentiels CNP et OaSIS, et indice d'automatisabilité.
5. Les 4 scores, le score général et le test de sensibilité (Gabriel pour le SQL).
6. 🔴 Schéma Supabase : présenter le plan avant de coder.
7. CI : lint, build et pytest.
8. Couche de données Supabase et feature flag.
9. Liste et fiche.
10. Pages Sources et Méthode.
11. Familles de tâches et conclusions (gabarit, sans IA).
12. 🔴 IA pour les intitulés ambigus : probablement inutile.
13. 🔴 Mise en ligne sur Vercel (Gabriel).
14. README, CV, LinkedIn.
