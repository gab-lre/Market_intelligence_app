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
--    V2 : aussi la famille, le score général et les 4 sous-scores (la fiche opportunité).
CREATE OR REPLACE TEMP TABLE report_showcase AS
SELECT s.noc21_code, n.noc21_name AS name, s.n_postings_12m,
       100 * (s.dynamic_ratio - 1) AS change_pct,
       s.overall_score IS NOT NULL AS is_ranked,
       s.wage_change,
       f.family_code, s.overall_score, s.demand_score, s.dynamic_score, s.tension_score,
       s.automation_score
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
LEFT JOIN occupation_families AS f USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase;

-- 7 bis. Les secteurs de chaque métier de la vitrine (V2), comme sur la fiche : offres uniques
--    des 12 derniers mois, offres DIRECTES seulement (les sites partenaires ne donnent pas le
--    secteur). La part d'un secteur est calculée sur toutes les offres directes du métier.
CREATE OR REPLACE TEMP TABLE report_direct_postings AS
SELECT u.noc21_code, u.naics
FROM unique_postings AS u
JOIN score_periods AS p
  ON p.period = 'recent_12m'
 AND u.first_posting_date >= p.start_date AND u.first_posting_date < p.end_date
WHERE NOT u.is_external
  AND u.noc21_code IN (SELECT noc21_code FROM report_showcase);

CREATE OR REPLACE TEMP TABLE report_direct_counts AS
SELECT noc21_code, count(*) AS n_direct_postings
FROM report_direct_postings
GROUP BY noc21_code;

-- Les 3 premiers secteurs (à égalité : ordre alphabétique).
CREATE OR REPLACE TEMP TABLE report_occupation_sectors AS
WITH counted AS (
    SELECT noc21_code, naics AS sector, count(*) AS n
    FROM report_direct_postings
    WHERE naics IS NOT NULL
    GROUP BY ALL
)
SELECT c.noc21_code, c.sector, c.n / d.n_direct_postings AS share,
       row_number() OVER (PARTITION BY c.noc21_code ORDER BY c.n DESC, c.sector) AS rank
FROM counted AS c
JOIN report_direct_counts AS d USING (noc21_code)
QUALIFY rank <= 3;

-- 8. L'effet de dose (offres uniques), sous des noms courts.
CREATE OR REPLACE TEMP TABLE report_dose AS
SELECT CASE sample_name WHEN 'Tous les métiers notés' THEN 'all'
                        ELSE 'without_category_1' END AS sample,
       n_occupations, change_per_10_points, t_stat
FROM dose_effect
WHERE version = 'unique';

-- 9. Les repères par famille : les offres uniques des 12 derniers mois des métiers de la
--    vitrine, chacune avec la famille de son métier (étape 11a).
CREATE OR REPLACE TEMP TABLE report_family_postings AS
SELECT f.family_code, u.province, trim(u.job_title) AS job_title,
       hourly_wage(u.salary_min, u.salary_max, u.salary_per) AS wage
FROM unique_postings AS u
JOIN score_periods AS p
  ON p.period = 'recent_12m'
 AND u.first_posting_date >= p.start_date AND u.first_posting_date < p.end_date
JOIN occupation_families AS f USING (noc21_code);

-- Les 3 provinces qui concentrent le plus d'offres (à égalité : ordre alphabétique) et
-- leur part dans les offres de la famille.
CREATE OR REPLACE TEMP TABLE report_family_provinces AS
WITH counted AS (
    SELECT family_code, province, count(*) AS n
    FROM report_family_postings
    WHERE province IS NOT NULL
    GROUP BY ALL
),
ranked AS (
    SELECT *, n / sum(n) OVER (PARTITION BY family_code) AS share,
           row_number() OVER (PARTITION BY family_code ORDER BY n DESC, province) AS rank
    FROM counted
)
SELECT family_code, province, share, rank FROM ranked WHERE rank <= 3;

-- Les 3 intitulés les plus fréquents. Les majuscules ne comptent pas pour regrouper
-- (« Census Enumerator » et « census enumerator » sont le même intitulé), mais l'intitulé
-- s'affiche sous son orthographe la plus fréquente (à égalité, la 1re par ordre alphabétique).
CREATE OR REPLACE TEMP TABLE report_family_titles AS
WITH spelled AS (
    SELECT family_code, lower(job_title) AS title_key, job_title, count(*) AS n
    FROM report_family_postings
    WHERE job_title IS NOT NULL AND job_title <> ''
    GROUP BY ALL
), counted AS (
    SELECT family_code, title_key, sum(n) AS n,
           first(job_title ORDER BY n DESC, job_title) AS job_title
    FROM spelled
    GROUP BY ALL
)
SELECT family_code, job_title,
       row_number() OVER (PARTITION BY family_code ORDER BY n DESC, title_key) AS rank
FROM counted
QUALIFY rank <= 3;

-- Le salaire horaire médian affiché (macro hourly_wage : unités converties, bornes de
-- 15 à 200 $/h) et le nombre de salaires ; report.py le met à NULL sous 30 salaires.
CREATE OR REPLACE TEMP TABLE report_family_wages AS
SELECT family_code, median(wage) AS wage_median, count(wage) AS n_wages
FROM report_family_postings
GROUP BY family_code;

-- Les chiffres de la famille (étape 11a) et son poids dans les offres de la vitrine.
CREATE OR REPLACE TEMP TABLE report_families AS
SELECT t.family_code, t.family_label AS label, t.n_occupations, t.n_postings_12m,
       t.n_postings_12m / sum(t.n_postings_12m) OVER () AS showcase_share,
       100 * (t.dynamic_ratio - 1) AS change_pct, t.n_rising, t.n_falling,
       w.wage_median, coalesce(w.n_wages, 0) AS n_wages
FROM task_families AS t
LEFT JOIN report_family_wages AS w USING (family_code);
