-- Rapport de contrôle par mois, affiché à la fin de load.py.
-- Parts en % de toutes les offres du mois, sauf rep_direct et rep_partner
-- (en % des offres directes et des offres des sites partenaires).
-- exact_duplicates : offres qui ont le même content_key ET la même date
-- qu'une autre offre du mois (elles ne sont pas comptées comme republications).
SELECT
    month,
    count(*) AS postings,
    round(100.0 * count(*) FILTER (WHERE noc21_code IS NULL) / count(*), 1) AS no_noc,
    round(100.0 * avg(is_republication::INTEGER), 1) AS rep,
    -- (a) l'offre précédente est-elle dans le même mois ou avant ?
    round(100.0 * count(*) FILTER (WHERE is_republication
        AND strftime(previous_posting_date, '%Y-%m') = month) / count(*), 1) AS rep_same_month,
    round(100.0 * count(*) FILTER (WHERE is_republication
        AND strftime(previous_posting_date, '%Y-%m') < month) / count(*), 1) AS rep_prior_month,
    -- (b) offres directes ou des sites partenaires
    round(100.0 * avg(is_republication::INTEGER) FILTER (WHERE NOT is_external), 1) AS rep_direct,
    round(100.0 * avg(is_republication::INTEGER) FILTER (WHERE is_external), 1) AS rep_partner,
    count(*) - count(DISTINCT (content_key, first_posting_date)) AS exact_duplicates
FROM postings_flagged
GROUP BY month
ORDER BY month;
