-- Les chiffres du rapport « insights » (étape 11d), lancés par pipeline/report.py.
-- Rien de nouveau n'est estimé ici : on relit les tables des étapes 5 et 11 (scores.py,
-- families.py) et on les met dans la forme du rapport. report.py crée d'abord 2 tables de
-- réglages : report_settings (trend_start, le premier mois de la pente) et
-- report_anomaly_months (les mois anormaux, exclus des comparaisons de niveau).

-- 1. La part des 2 groupes par année (de janvier au dernier mois chargé) : la variante
--    principale (offres uniques, sans minimum d'offres), toutes FEER confondues (teer NULL).
CREATE OR REPLACE TEMP TABLE report_yearly AS
SELECT year,
       max(group_share) FILTER (WHERE group_name = 'automatisable') AS automatable_share,
       max(group_share) FILTER (WHERE group_name = 'témoin') AS control_share
FROM control_group_shares
WHERE version = 'unique' AND variant = 'sans minimum' AND teer IS NULL
GROUP BY year
ORDER BY year;

-- 2. Les parts mensuelles, par flux (offres directes, sites partenaires, tous).
CREATE OR REPLACE TEMP TABLE report_monthly AS
SELECT strftime(month, '%Y-%m') AS month, flow, n_postings, automatable_share
FROM control_group_monthly
ORDER BY month, flow;

-- 3. La pente : dans le flux « tous », chaque mois depuis trend_start (hors mois anormaux)
--    comparé au mois retenu précédent. lag() lit la ligne d'avant dans l'ordre des mois.
CREATE OR REPLACE TEMP TABLE report_trend AS
WITH kept AS (
    SELECT m.month, m.automatable_share
    FROM report_monthly AS m, report_settings AS s
    WHERE m.flow = 'tous' AND m.month >= s.trend_start
      AND m.month NOT IN (SELECT month FROM report_anomaly_months)
),
compared AS (
    SELECT automatable_share < lag(automatable_share) OVER (ORDER BY month) AS is_decline
    FROM kept
)
SELECT count(is_decline) AS compared_months,            -- le 1er mois n'a pas de précédent
       count(*) FILTER (WHERE is_decline) AS declining_months
FROM compared;

-- 4. Les mois du début (les 3 premiers) et de la fin (les 3 derniers, hors mois anormaux).
CREATE OR REPLACE TEMP TABLE report_period_months AS
WITH months AS (SELECT DISTINCT month FROM report_monthly),
start_months AS (SELECT month FROM months ORDER BY month LIMIT 3),
end_months AS (
    SELECT month FROM months
    WHERE month NOT IN (SELECT month FROM report_anomaly_months)
    ORDER BY month DESC LIMIT 3
)
SELECT 'start' AS period, month FROM start_months
UNION ALL
SELECT 'end', month FROM end_months;

-- 5. Dans chaque flux, la part moyenne au début et à la fin (moyenne simple des 3 mois).
CREATE OR REPLACE TEMP TABLE report_flows AS
SELECT m.flow,
       avg(m.automatable_share) FILTER (WHERE p.period = 'start') AS start_share,
       avg(m.automatable_share) FILTER (WHERE p.period = 'end') AS end_share
FROM report_monthly AS m
JOIN report_period_months AS p USING (month)
GROUP BY m.flow
ORDER BY m.flow;

-- 6. La part des offres venues des sites partenaires, au début et à la fin : les
--    automatisables y pèsent 2 fois plus, donc une partie de la baisse du total est mécanique.
CREATE OR REPLACE TEMP TABLE report_partner_postings AS
SELECT p.period,
       sum(m.n_postings) FILTER (WHERE m.flow = 'partenaires')
         / sum(m.n_postings) FILTER (WHERE m.flow = 'tous') AS partner_share
FROM report_monthly AS m
JOIN report_period_months AS p USING (month)
GROUP BY p.period;

-- 7. Les métiers de la vitrine (offres uniques) : volume, évolution de la part sur 1 an,
--    classés ou non, et la variation du salaire médian (Tension).
CREATE OR REPLACE TEMP TABLE report_showcase AS
SELECT s.noc21_code, n.noc21_name AS name, s.n_postings_12m,
       100 * (s.dynamic_ratio - 1) AS change_pct,
       s.overall_score IS NOT NULL AS is_ranked,
       s.wage_change
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase;

-- 8. L'effet de dose (offres uniques), sous des noms courts.
CREATE OR REPLACE TEMP TABLE report_dose AS
SELECT CASE sample_name WHEN 'Tous les métiers notés' THEN 'all'
                        ELSE 'without_category_1' END AS sample,
       n_occupations, change_per_10_points, t_stat
FROM dose_effect
WHERE version = 'unique';
