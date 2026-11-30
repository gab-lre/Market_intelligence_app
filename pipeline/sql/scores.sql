-- Les 4 scores et le score général par code CNP (étape 5).
-- Lancé par scores.py, après score_weights.sql. Chaque calcul est fait dans les
-- 2 versions des offres : 'unique' (vue unique_postings) et 'all' (table postings).
-- On compare toujours des PARTS (offres du métier / offres du Canada sur la même
-- période), jamais des volumes : le volume est divisé par 2 à partir de 2025.

-- 1. Les 4 fenêtres, calculées à partir du mois le plus récent des offres
--    (jamais écrites en dur). start_date est inclus, end_date est exclu.
--    Avec un dernier mois 2026-10 : 12 derniers mois = 2025-11 à 2026-10, etc.
CREATE OR REPLACE TABLE score_periods AS
WITH last AS (  -- 1er jour du mois le plus récent, par ex. 2026-10-01
    SELECT CAST(date_trunc('month', max(first_posting_date)) AS DATE) AS m FROM postings
)
SELECT 'recent_12m' AS period, CAST(m - INTERVAL 11 MONTH AS DATE) AS start_date,
       CAST(m + INTERVAL 1 MONTH AS DATE) AS end_date FROM last             -- 2025-11 à 2026-10
UNION ALL SELECT 'prev_12m', CAST(m - INTERVAL 23 MONTH AS DATE),
       CAST(m - INTERVAL 11 MONTH AS DATE) FROM last                        -- 2024-11 à 2025-10
UNION ALL SELECT 'recent_3m', CAST(m - INTERVAL 2 MONTH AS DATE),
       CAST(m + INTERVAL 1 MONTH AS DATE) FROM last                         -- 2026-08 à 2026-10
UNION ALL SELECT 'prev_3m', CAST(m - INTERVAL 14 MONTH AS DATE),
       CAST(m - INTERVAL 11 MONTH AS DATE) FROM last;                       -- 2025-08 à 2025-10

-- 2. Moyenne pondérée des 4 scores. Si un seul score est NULL, le résultat est
--    NULL (en SQL, toute opération avec NULL donne NULL) : un score absent ne
--    peut jamais faire monter un métier, qui est alors « non classé ».
CREATE OR REPLACE MACRO weighted_score(
    demand, dynamic, tension, automation, w_demand, w_dynamic, w_tension, w_automation
) AS
    (w_demand * demand + w_dynamic * dynamic + w_tension * tension + w_automation * automation)
    / (w_demand + w_dynamic + w_tension + w_automation);

-- 3. Les 2 versions des offres empilées, avec le salaire horaire (NULL si
--    absent ou aberrant) et son unité. Vue réutilisée par control_group.sql.
CREATE OR REPLACE VIEW postings_by_version AS
SELECT 'unique' AS version, noc21_code, first_posting_date, is_external, salary_per,
       hourly_wage(salary_min, salary_max, salary_per) AS wage
FROM unique_postings
UNION ALL
SELECT 'all', noc21_code, first_posting_date, is_external, salary_per,
       hourly_wage(salary_min, salary_max, salary_per)
FROM postings;

-- 4. Les mesures brutes et les 4 scores, une ligne par code et par version.
CREATE OR REPLACE TABLE occupation_metrics AS
WITH in_periods AS (
    -- Une ligne par offre et par fenêtre qui la contient. Une offre de 2026-09
    -- est à la fois dans recent_12m et dans recent_3m ; une offre de 2023, dans aucune.
    SELECT v.version, v.noc21_code, v.salary_per, v.wage, p.period
    FROM postings_by_version AS v
    JOIN score_periods AS p
      ON v.first_posting_date >= p.start_date AND v.first_posting_date < p.end_date
),
counts AS (
    -- Par code et par version : les offres de chaque fenêtre et la médiane des
    -- salaires (affichée). FILTER restreint l'agrégat à une fenêtre.
    -- Les offres sans code CNP forment un groupe NULL : elles comptent dans le
    -- total du Canada, mais n'ont pas de score.
    SELECT version, noc21_code,
           count(*) FILTER (WHERE period = 'recent_12m') AS n_12m,
           count(*) FILTER (WHERE period = 'recent_3m') AS n_3m,
           count(*) FILTER (WHERE period = 'prev_3m') AS n_prev_3m,
           median(wage) FILTER (WHERE period = 'recent_12m') AS wage_median_12m,
           median(wage) FILTER (WHERE period = 'prev_12m') AS wage_median_prev_12m
    FROM in_periods
    GROUP BY version, noc21_code
),
wages_by_unit AS (
    -- La médiane par unité de salaire (l'heure avec l'heure, l'année avec
    -- l'année) : si la part des offres « à l'heure » change, la médiane globale
    -- bouge sans qu'aucun salaire ne change (effet de composition).
    SELECT version, noc21_code, salary_per,
           count(wage) FILTER (WHERE period = 'recent_12m') AS n_recent,  -- count(x) ignore les NULL
           count(wage) FILTER (WHERE period = 'prev_12m') AS n_prev,
           median(wage) FILTER (WHERE period = 'recent_12m') AS median_recent,
           median(wage) FILTER (WHERE period = 'prev_12m') AS median_prev
    FROM in_periods
    WHERE wage IS NOT NULL
    GROUP BY version, noc21_code, salary_per
),
tension AS (
    -- La variation en % de la médiane de chaque unité, puis leur moyenne
    -- pondérée par le nombre de salaires de la période précédente. Seules
    -- comptent les unités avec au moins 30 salaires dans chacune des 2 périodes.
    SELECT version, noc21_code,
           sum(n_prev * 100 * (median_recent / median_prev - 1)) / sum(n_prev) AS wage_change,
           count(*) AS n_wage_units  -- nombre d'unités retenues
    FROM wages_by_unit
    WHERE n_recent >= 30 AND n_prev >= 30
    GROUP BY version, noc21_code
),
totals AS (
    -- Les offres du Canada sur chaque fenêtre (dénominateur des parts).
    SELECT version, sum(n_12m) AS total_12m, sum(n_3m) AS total_3m,
           sum(n_prev_3m) AS total_prev_3m
    FROM counts
    GROUP BY version
),
measures AS (
    -- Les mesures brutes. On part de occupations (516 codes) × 2 versions :
    -- un code sans offre a des comptes à 0 au lieu de disparaître.
    SELECT o.noc21_code, v.version, o.teer, o.automation_index,
           o.automation_percentile,  -- centile parmi les 516 codes : sert au seuil de la vitrine
           o.is_information_work,
           coalesce(c.n_12m, 0) AS n_postings_12m,
           coalesce(c.n_12m, 0) >= 200 AS is_scored,  -- minimum de volume pour avoir des scores
           coalesce(c.n_12m, 0) >= 200 AND o.automation_percentile >= 75
               AND o.is_information_work AS is_showcase,  -- seuil C de la vitrine
           coalesce(c.n_3m, 0) AS n_postings_3m,             -- pour expliquer la Dynamique
           coalesce(c.n_prev_3m, 0) AS n_postings_prev_3m,
           coalesce(c.n_12m, 0) / t.total_12m AS demand_share,
           -- part sur les 3 derniers mois ÷ part sur les mêmes 3 mois un an plus tôt ;
           -- NULL sous 30 offres sur l'une des 2 périodes (trop peu pour un ratio stable)
           CASE WHEN c.n_3m >= 30 AND c.n_prev_3m >= 30
                THEN (c.n_3m / t.total_3m) / (c.n_prev_3m / t.total_prev_3m) END AS dynamic_ratio,
           c.wage_median_12m, c.wage_median_prev_12m,
           -- variation par unité (NULL si aucune unité n'a 30 salaires dans les 2 périodes)
           w.wage_change, coalesce(w.n_wage_units, 0) AS n_wage_units
    FROM occupations AS o
    CROSS JOIN (VALUES ('unique'), ('all')) AS v(version)
    JOIN totals AS t ON t.version = v.version
    LEFT JOIN counts AS c ON c.noc21_code = o.noc21_code AND c.version = v.version
    LEFT JOIN tension AS w ON w.noc21_code = o.noc21_code AND w.version = v.version
)
-- Les scores en rang centile : percent_rank() = (rang − 1) / (nombre − 1), de 0
-- (le plus bas) à 1 (le plus haut), puis × 100. Le classement se fait par version,
-- et seulement parmi les métiers notés (is_scored) dont la mesure n'est pas NULL :
-- c'est le rôle du 2e critère de PARTITION BY. Les autres lignes reçoivent NULL.
SELECT *,
       CASE WHEN is_scored THEN 100 * percent_rank() OVER (
           PARTITION BY version, is_scored ORDER BY demand_share) END AS demand_score,
       CASE WHEN is_scored AND dynamic_ratio IS NOT NULL THEN 100 * percent_rank() OVER (
           PARTITION BY version, is_scored AND dynamic_ratio IS NOT NULL
           ORDER BY dynamic_ratio) END AS dynamic_score,
       -- Tension : un salaire médian qui monte plus vite = des employeurs qui
       -- peinent davantage à recruter, donc un score plus haut
       CASE WHEN is_scored AND wage_change IS NOT NULL THEN 100 * percent_rank() OVER (
           PARTITION BY version, is_scored AND wage_change IS NOT NULL
           ORDER BY wage_change) END AS tension_score,
       -- Automatisabilité : classée comme les 3 autres, à partir de l'indice brut
       -- (étape 4) et parmi les seuls métiers notés, pour être sur la même base
       CASE WHEN is_scored THEN 100 * percent_rank() OVER (
           PARTITION BY version, is_scored ORDER BY automation_index) END AS automation_score
FROM measures;

-- 5. Le score général avec chaque jeu de poids (pour le test de sensibilité).
CREATE OR REPLACE TABLE overall_scores AS
SELECT m.noc21_code, m.version, w.weight_set, w.is_main,
       weighted_score(m.demand_score, m.dynamic_score, m.tension_score, m.automation_score,
                      w.demand, w.dynamic, w.tension, w.automation) AS overall_score
FROM occupation_metrics AS m
CROSS JOIN score_weights AS w  -- chaque métier × chaque jeu de poids
WHERE m.is_scored;

-- 6. La table finale : les mesures, les scores et le score général du jeu principal.
--    n_scores = le nombre de scores présents ; unranked_reason dit pourquoi un
--    métier est « non classé » (overall_score NULL), NULL s'il est classé.
CREATE OR REPLACE TABLE occupation_scores AS
SELECT m.*,
       o.overall_score,
       CASE WHEN m.is_scored THEN
           (m.demand_score IS NOT NULL)::INTEGER + (m.dynamic_score IS NOT NULL)::INTEGER
           + (m.tension_score IS NOT NULL)::INTEGER + (m.automation_score IS NOT NULL)::INTEGER
       END AS n_scores,
       CASE WHEN NOT m.is_scored THEN 'moins de 200 offres sur 12 mois'
            WHEN m.dynamic_score IS NULL
                THEN 'Dynamique absente : moins de 30 offres sur l''une des 2 périodes de 3 mois'
            WHEN m.tension_score IS NULL
                THEN 'Tension absente : aucune unité de salaire avec 30 salaires sur les 2 périodes'
       END AS unranked_reason
FROM occupation_metrics AS m
LEFT JOIN overall_scores AS o
  ON o.noc21_code = m.noc21_code AND o.version = m.version AND o.is_main;
