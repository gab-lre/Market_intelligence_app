-- Les tables à publier dans Supabase (étape 6). Lancé par publish.py, après scores.py.
-- Une vue publish_<table> par table en ligne, avec EXACTEMENT les colonnes (et l'ordre)
-- des migrations de supabase/migrations/ (0001, 0002, puis 0003) : un test le vérifie.
-- Vues temporaires (TEMP) : elles n'existent que pendant le script, rien n'est
-- ajouté à data/market.duckdb. Aucune colonne de niveau offre (identifiant, ville,
-- intitulé d'origine) ne sort d'ici : seulement des agrégats.

-- 1. Un métier par ligne. is_showcase vient de la version principale, 'unique'.
CREATE OR REPLACE TEMP VIEW publish_mi_occupations AS
SELECT o.noc21_code, o.noc21_name,
       CAST(o.teer AS SMALLINT) AS teer,
       CAST(n.broad_category AS SMALLINT) AS broad_category,
       o.automation_index, o.automation_percentile, o.rc, o.nr, o.ma, o.automation_degree,
       o.is_information_work,
       coalesce(s.is_showcase, false) AS is_showcase
FROM occupations AS o
JOIN noc_names AS n USING (noc21_code)
LEFT JOIN occupation_scores AS s ON s.noc21_code = o.noc21_code AND s.version = 'unique';

-- 2. Les mesures et les scores, pour les 2 versions (sans les colonnes déjà dans mi_occupations).
CREATE OR REPLACE TEMP VIEW publish_mi_occupation_scores AS
SELECT noc21_code, version, n_postings_12m, n_postings_3m, n_postings_prev_3m,
       demand_share, dynamic_ratio, wage_median_12m, wage_median_prev_12m, wage_change,
       n_wage_units, demand_score, dynamic_score, tension_score, automation_score,
       overall_score, CAST(n_scores AS SMALLINT) AS n_scores, is_scored, is_showcase,
       unranked_reason
FROM occupation_scores
WHERE noc21_code IN (SELECT noc21_code FROM occupations);  -- la clé étrangère l'exige

-- 3. La courbe de la fiche : chaque métier × chaque mois, même à 0 offre.
CREATE OR REPLACE TEMP VIEW publish_mi_occupation_monthly AS
WITH counts AS (
    -- Offres, médiane du salaire horaire et nombre de salaires, par version, code et mois.
    -- Les offres sans code CNP (noc21_code NULL) forment un groupe à part : elles
    -- comptent dans le total du Canada, mais n'ont pas de courbe.
    SELECT version, noc21_code, strftime(first_posting_date, '%Y-%m') AS month,
           count(*) AS n_postings, median(wage) AS wage_median, count(wage) AS n_wages
    FROM postings_by_version
    GROUP BY ALL
),
totals AS (  -- dénominateur de la part : toutes les offres du Canada ce mois-là
    SELECT version, month, sum(n_postings) AS total FROM counts GROUP BY ALL
),
grid AS (  -- produit cartésien : chaque métier avec chaque mois chargé
    SELECT o.noc21_code, m.month
    FROM occupations AS o
    CROSS JOIN (SELECT DISTINCT month FROM totals) AS m
)
SELECT g.noc21_code, g.month,
       coalesce(u.n_postings, 0) AS n_postings_unique,       -- pas de ligne = 0 offre
       coalesce(u.n_postings, 0) / tu.total AS share_unique,
       coalesce(a.n_postings, 0) AS n_postings_all,
       coalesce(a.n_postings, 0) / ta.total AS share_all,
       u.wage_median,                                         -- NULL s'il n'y a aucun salaire
       coalesce(u.n_wages, 0) AS n_wages
FROM grid AS g
LEFT JOIN counts AS u ON u.version = 'unique' AND u.noc21_code = g.noc21_code AND u.month = g.month
LEFT JOIN counts AS a ON a.version = 'all' AND a.noc21_code = g.noc21_code AND a.month = g.month
JOIN totals AS tu ON tu.version = 'unique' AND tu.month = g.month
JOIN totals AS ta ON ta.version = 'all' AND ta.month = g.month;

-- 4. Les 5 intitulés les plus fréquents par métier, sur les 12 derniers mois (offres uniques).
--    On publie job_title (l'intitulé normalisé), jamais original_job_title.
CREATE OR REPLACE TEMP VIEW publish_mi_occupation_titles AS
WITH counted AS (
    SELECT u.noc21_code, u.job_title, count(*) AS n_postings
    FROM unique_postings AS u
    JOIN score_periods AS p
      ON p.period = 'recent_12m'
     AND u.first_posting_date >= p.start_date AND u.first_posting_date < p.end_date
    WHERE u.job_title IS NOT NULL
      AND u.noc21_code IN (SELECT noc21_code FROM occupations)
    GROUP BY ALL
),
ranked AS (
    -- row_number() numérote 1, 2, 3… les intitulés de chaque métier, du plus fréquent
    -- au moins fréquent ; à égalité, l'ordre alphabétique rend le choix reproductible.
    SELECT *, row_number() OVER (
               PARTITION BY noc21_code ORDER BY n_postings DESC, job_title) AS rank
    FROM counted
)
SELECT noc21_code, CAST(rank AS SMALLINT) AS rank, job_title, n_postings
FROM ranked
WHERE rank <= 5;

-- 4 bis. Les offres uniques des 12 derniers mois, base des 2 vues suivantes (étape 9).
--        Même fenêtre et mêmes offres que les intitulés : les chiffres de la fiche concordent.
CREATE OR REPLACE TEMP VIEW recent_12m_postings AS
SELECT u.noc21_code, u.province, u.naics, u.is_external
FROM unique_postings AS u
JOIN score_periods AS p
  ON p.period = 'recent_12m'
 AND u.first_posting_date >= p.start_date AND u.first_posting_date < p.end_date
WHERE u.noc21_code IN (SELECT noc21_code FROM occupations);

-- 4 ter. Les offres d'un métier par province. Aucune province n'est vide dans les données ;
--        le filtre protège la clé primaire si cela changeait.
CREATE OR REPLACE TEMP VIEW publish_mi_occupation_provinces AS
SELECT noc21_code, province, count(*) AS n_postings
FROM recent_12m_postings
WHERE province IS NOT NULL
GROUP BY ALL;

-- 4 quater. Les offres d'un métier par secteur (SCIAN). Le secteur n'existe que pour les
--           offres directes : les sites partenaires ne le donnent jamais, on ne l'invente pas.
--           La somme des secteurs d'un métier = ses offres directes.
CREATE OR REPLACE TEMP VIEW publish_mi_occupation_sectors AS
SELECT noc21_code, naics AS sector, count(*) AS n_postings
FROM recent_12m_postings
WHERE NOT is_external AND naics IS NOT NULL
GROUP BY ALL;

-- 4 quinquies. Les familles de tâches (étape 11, families.py) et la famille de chaque métier
--              de la vitrine. Seuls les métiers de la vitrine ont une famille.
CREATE OR REPLACE TEMP VIEW publish_mi_task_families AS
SELECT family_code, family_label, CAST(n_occupations AS INTEGER) AS n_occupations,
       CAST(n_postings_12m AS BIGINT) AS n_postings_12m,  -- HUGEINT (somme) n'existe pas dans Postgres
       demand_share, dynamic_ratio,
       CAST(n_rising AS INTEGER) AS n_rising, CAST(n_falling AS INTEGER) AS n_falling,
       CAST(n_without_dynamic AS INTEGER) AS n_without_dynamic,
       activity_1, activity_2, activity_3
FROM task_families;

CREATE OR REPLACE TEMP VIEW publish_mi_occupation_families AS
SELECT noc21_code, family_code FROM occupation_families;

-- 5. Comparaison avec le groupe témoin par année. Le total « toutes FEER » a un teer
--    NULL dans DuckDB ; une clé primaire n'accepte pas NULL, il devient 'toutes'.
CREATE OR REPLACE TEMP VIEW publish_mi_group_shares_yearly AS
SELECT version, variant, coalesce(CAST(teer AS VARCHAR), 'toutes') AS feer, group_name,
       CAST(year AS SMALLINT) AS year, n_occupations,
       CAST(n_postings AS BIGINT) AS n_postings,  -- HUGEINT (somme) n'existe pas dans Postgres
       group_share
FROM control_group_shares;

-- 6. Comparaison avec le groupe témoin par mois et par flux.
CREATE OR REPLACE TEMP VIEW publish_mi_group_shares_monthly AS
SELECT strftime(month, '%Y-%m') AS month, flow, n_postings, automatable_share, control_share
FROM control_group_monthly;

-- 7 à 9. Les tables de la page Méthode, telles quelles.
CREATE OR REPLACE TEMP VIEW publish_mi_score_weights AS
SELECT weight_set, label, demand, dynamic, tension, automation, is_main FROM score_weights;

CREATE OR REPLACE TEMP VIEW publish_mi_score_robustness AS
SELECT comparison, scope, n_occupations, spearman, top20_kept FROM score_robustness;

CREATE OR REPLACE TEMP VIEW publish_mi_dose_effect AS
SELECT version, sample_name, n_occupations, slope, r2, t_stat, change_per_10_points
FROM dose_effect;

-- 10. Les fenêtres, en mois inclus : end_date est exclu dans DuckDB, donc on recule d'un mois.
CREATE OR REPLACE TEMP VIEW publish_mi_score_periods AS
SELECT period, strftime(start_date, '%Y-%m') AS start_month,
       strftime(end_date - INTERVAL 1 MONTH, '%Y-%m') AS end_month
FROM score_periods;

-- 11. L'historique des chargements, tel quel.
CREATE OR REPLACE TEMP VIEW publish_mi_load_runs AS
SELECT month, loaded_at, row_count, source_format, duration_seconds FROM load_runs;

-- 12. Une seule ligne qui résume la publication.
CREATE OR REPLACE TEMP VIEW publish_mi_publication AS
SELECT CAST(1 AS SMALLINT) AS id,
       current_timestamp AS published_at,
       min(month) AS first_month, max(month) AS last_month,
       CAST(count(DISTINCT month) AS INTEGER) AS n_months,
       count(*) AS n_postings_all,
       (SELECT count(*) FROM unique_postings) AS n_postings_unique
FROM postings;
