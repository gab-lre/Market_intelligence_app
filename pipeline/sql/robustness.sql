-- Robustesse du score général (étape 5), lancée par scores.py après scores.sql.
-- 2 tests : changer les poids (score_weights), et changer de version des offres
-- ('unique' contre 'all'). Pour chacun : la corrélation de Spearman et le nombre
-- de métiers du top 20 qui restent dans le top 20.
CREATE OR REPLACE TABLE score_robustness AS
WITH scores AS (
    -- Le score général de chaque métier classé (les « non classés » sont exclus),
    -- pour chaque version et jeu de poids.
    SELECT o.noc21_code, o.version, o.weight_set, o.is_main, o.overall_score, m.is_showcase
    FROM overall_scores AS o
    JOIN occupation_metrics AS m USING (noc21_code, version)
    WHERE o.overall_score IS NOT NULL
),
pairs AS (
    -- Une ligne par métier et par comparaison : score_a (la référence) et score_b.
    -- Test 1 : version 'unique', poids principaux contre chaque variante.
    SELECT 'Poids : ' || b.weight_set AS comparison, a.noc21_code, a.is_showcase,
           a.overall_score AS score_a, b.overall_score AS score_b
    FROM scores AS a
    JOIN scores AS b ON b.noc21_code = a.noc21_code AND b.version = a.version
    WHERE a.version = 'unique' AND a.is_main AND NOT b.is_main
    UNION ALL
    -- Test 2 : poids principaux, version 'unique' contre 'all'. La jointure
    -- (JOIN) garde les métiers notés dans les 2 versions ; la vitrine est celle
    -- de la version 'unique'.
    SELECT 'Versions : unique contre all', a.noc21_code, a.is_showcase,
           a.overall_score, b.overall_score
    FROM scores AS a
    JOIN scores AS b ON b.noc21_code = a.noc21_code AND b.weight_set = a.weight_set
    WHERE a.is_main AND a.version = 'unique' AND b.version = 'all'
),
scoped AS (
    -- 2 périmètres : tous les métiers notés, puis la vitrine seule.
    SELECT *, 'Métiers notés' AS scope FROM pairs
    UNION ALL
    SELECT *, 'Vitrine' FROM pairs WHERE is_showcase
),
ranked AS (
    -- Les rangs, recalculés dans chaque comparaison et chaque périmètre.
    -- Croissants pour Spearman, décroissants (1 = le meilleur) pour le top 20.
    SELECT *,
           rank() OVER (PARTITION BY comparison, scope ORDER BY score_a) AS rank_a,
           rank() OVER (PARTITION BY comparison, scope ORDER BY score_b) AS rank_b,
           rank() OVER (PARTITION BY comparison, scope ORDER BY score_a DESC) AS top_a,
           rank() OVER (PARTITION BY comparison, scope ORDER BY score_b DESC) AS top_b
    FROM scoped
)
-- Spearman = la corrélation de Pearson (corr) appliquée aux rangs.
SELECT comparison, scope,
       count(*) AS n_occupations,
       corr(rank_a, rank_b) AS spearman,
       count(*) FILTER (WHERE top_a <= 20 AND top_b <= 20) AS top20_kept  -- dans les 2 top 20
FROM ranked
GROUP BY comparison, scope
ORDER BY comparison, scope;
