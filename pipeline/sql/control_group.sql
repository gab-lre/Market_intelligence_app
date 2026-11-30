-- Comparaison avec le groupe témoin et effet de dose (étape 5).
-- Lancée par scores.py après scores.sql. On écrit « associé à », jamais « causé par ».

-- 1. Les groupes : une ligne par version, variante et métier d'un des 2 groupes.
CREATE OR REPLACE TABLE control_groups AS
WITH variants AS (
    -- Variante principale : sans minimum d'offres, car un groupe additionne les
    -- offres de tous ses métiers. Contrôle : au moins 200 offres sur 12 mois.
    SELECT * FROM (VALUES ('sans minimum', 0), ('minimum 200', 200)) AS v(variant, min_postings)
),
candidates AS (
    -- Chaque métier va au plus dans 1 groupe : automatisable (règle A) ou témoin (centile < 50).
    SELECT m.version, v.variant, m.noc21_code, m.teer,
           CASE WHEN m.automation_percentile >= 75 AND m.is_information_work THEN 'automatisable'
                WHEN m.automation_percentile < 50 THEN 'témoin' END AS group_name
    FROM occupation_metrics AS m
    CROSS JOIN variants AS v
    WHERE m.n_postings_12m >= v.min_postings
)
-- Le témoin ne garde que les FEER où il y a au moins un métier automatisable
-- (même version, même variante) : on compare des niveaux de formation égaux.
SELECT c.* FROM candidates AS c
WHERE c.group_name = 'automatisable'
   OR (c.group_name = 'témoin' AND c.teer IN (
          SELECT a.teer FROM candidates AS a
          WHERE a.group_name = 'automatisable'
            AND a.version = c.version AND a.variant = c.variant));

-- 2. La part des offres de chaque groupe, par année (de janvier au dernier mois
--    chargé, pour chaque année), par FEER et au total.
CREATE OR REPLACE TABLE control_group_shares AS
WITH last AS (  -- le mois le plus récent : 10 pour 2026-10
    SELECT month(max(first_posting_date)) AS last_month FROM postings
),
yearly AS (
    -- Offres par code et par année, de janvier au mois le plus récent (janvier à
    -- octobre), pour comparer les mêmes mois chaque année.
    SELECT p.version, p.noc21_code, year(p.first_posting_date) AS year, count(*) AS n_postings
    FROM postings_by_version AS p, last
    WHERE month(p.first_posting_date) <= last.last_month
    GROUP BY ALL
),
canada AS (  -- dénominateur : toutes les offres du Canada, mêmes mois, même version
    SELECT version, year, sum(n_postings) AS total FROM yearly GROUP BY ALL
),
summed AS (
    -- GROUPING SETS fait 2 regroupements en une requête : par FEER, puis
    -- toutes FEER confondues (teer vaut alors NULL, c'est la ligne « Total »).
    SELECT g.version, g.variant, g.teer, g.group_name, y.year,
           count(DISTINCT g.noc21_code) AS n_occupations,
           sum(y.n_postings) AS n_postings
    FROM control_groups AS g
    JOIN yearly AS y USING (version, noc21_code)
    GROUP BY GROUPING SETS ((g.version, g.variant, g.teer, g.group_name, y.year),
                            (g.version, g.variant, g.group_name, y.year))
)
SELECT s.*, s.n_postings / c.total AS group_share  -- la part du groupe dans les offres du Canada
FROM summed AS s
JOIN canada AS c USING (version, year);

-- 3. Les mêmes parts, mois par mois depuis janvier de l'année précédente, dans
--    chaque flux : une baisse visible dans un seul flux serait un changement de
--    la source, pas de la demande. Offres uniques, groupes sans minimum.
--    La part se calcule DANS le flux (offres du groupe ÷ offres du flux) : les
--    automatisables pèsent 2 fois plus chez les partenaires, et la part des
--    partenaires change, donc le total mélange 2 effets.
CREATE OR REPLACE TABLE control_group_monthly AS
WITH start AS (  -- 1er janvier de l'année précédente : 2025-01-01
    SELECT make_date(year(max(first_posting_date)) - 1, 1, 1) AS start_date FROM postings
),
tagged AS (
    -- Chaque offre avec son groupe (NULL si son métier n'est dans aucun groupe)
    SELECT CAST(date_trunc('month', p.first_posting_date) AS DATE) AS month,
           p.is_external, g.group_name
    FROM postings_by_version AS p
    CROSS JOIN start
    LEFT JOIN control_groups AS g
      ON g.noc21_code = p.noc21_code AND g.version = p.version AND g.variant = 'sans minimum'
    WHERE p.version = 'unique' AND p.first_posting_date >= start.start_date
)
-- GROUPING SETS : par mois et par flux, puis par mois tous flux confondus.
-- GROUPING(is_external) vaut 1 sur les lignes « tous flux ».
SELECT month,
       CASE WHEN GROUPING(is_external) = 1 THEN 'tous'
            WHEN is_external THEN 'partenaires' ELSE 'directes' END AS flow,
       count(*) AS n_postings,
       count(*) FILTER (WHERE group_name = 'automatisable') / count(*) AS automatable_share,
       count(*) FILTER (WHERE group_name = 'témoin') / count(*) AS control_share
FROM tagged
GROUP BY GROUPING SETS ((month, is_external), (month));

-- 4. L'effet de dose : parmi les métiers notés (au moins 200 offres), la pente
--    de ln(dynamic_ratio) sur automation_percentile. Le log rend une hausse et
--    une baisse symétriques (× 2 et ÷ 2 donnent +0,69 et −0,69).
--    regr_slope(y, x) = la pente des moindres carrés ; regr_r2 = la part de la
--    variance de y expliquée par x. t = r × √(n − 2) / √(1 − r²) teste si la
--    pente est différente de 0 (|t| > 1,96 : significatif au seuil de 5 %).
CREATE OR REPLACE TABLE dose_effect AS
WITH sample AS (
    SELECT m.version, n.broad_category, m.automation_percentile,
           ln(m.dynamic_ratio) AS log_ratio
    FROM occupation_metrics AS m
    JOIN noc_names AS n USING (noc21_code)
    WHERE m.is_scored AND m.dynamic_ratio IS NOT NULL
),
samples AS (
    SELECT *, 'Tous les métiers notés' AS sample_name FROM sample
    UNION ALL  -- contrôle : sans la grande catégorie 1 (affaires, finance, administration)
    SELECT *, 'Sans la grande catégorie 1' FROM sample WHERE broad_category <> 1
)
SELECT version, sample_name,
       count(*) AS n_occupations,
       regr_slope(log_ratio, automation_percentile) AS slope,
       regr_r2(log_ratio, automation_percentile) AS r2,
       sign(slope) * sqrt(r2) * sqrt(n_occupations - 2) / sqrt(1 - r2) AS t_stat,
       -- effet de +10 points de centile sur le ratio, en % : exp(10 × pente) − 1
       100 * (exp(10 * slope) - 1) AS change_per_10_points
FROM samples
GROUP BY version, sample_name;
