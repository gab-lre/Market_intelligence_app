-- Requêtes du rapport de l'étape 5, affichées par scores.py après le calcul.
-- Chaque requête commence par une ligne « -- ## Titre » : scores.py découpe le
-- fichier sur ces lignes. Rien n'est calculé ici, on ne fait que mettre en forme.

-- ## Les fenêtres (calculées à partir du mois le plus récent ; fin exclue)
SELECT * FROM score_periods;

-- ## Top 20 de la vitrine par score général (offres uniques, poids principaux)
SELECT s.noc21_code AS cnp, left(n.noc21_name, 45) AS metier, s.teer AS feer,
       round(s.demand_score) AS demande, round(s.dynamic_score) AS dynamique,
       round(s.tension_score) AS tension, round(s.automation_score) AS automat,
       round(s.overall_score, 1) AS general, s.n_scores,
       s.n_postings_12m AS offres_12m, round(s.wage_median_12m, 2) AS salaire_h,
       round(s.wage_change, 1) AS var_salaire_pct
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase AND s.overall_score IS NOT NULL
ORDER BY s.overall_score DESC
LIMIT 20;

-- ## Vitrine : métiers non classés (un score absent, donc pas de score général)
SELECT s.noc21_code AS cnp, left(n.noc21_name, 45) AS metier, s.n_scores, s.unranked_reason AS raison
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase AND s.overall_score IS NULL
ORDER BY s.noc21_code;

-- ## Vitrine : les 10 Dynamiques les plus en baisse (ratio = part 3 mois ÷ même période un an plus tôt)
SELECT s.noc21_code AS cnp, left(n.noc21_name, 45) AS metier, s.teer AS feer,
       round(s.dynamic_ratio, 2) AS ratio, s.n_postings_prev_3m AS offres_avant,
       s.n_postings_3m AS offres_apres, round(s.dynamic_score) AS dynamique
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase AND s.dynamic_ratio IS NOT NULL
ORDER BY s.dynamic_ratio
LIMIT 10;

-- ## Vitrine : les 10 Dynamiques les plus en hausse
SELECT s.noc21_code AS cnp, left(n.noc21_name, 45) AS metier, s.teer AS feer,
       round(s.dynamic_ratio, 2) AS ratio, s.n_postings_prev_3m AS offres_avant,
       s.n_postings_3m AS offres_apres, round(s.dynamic_score) AS dynamique
FROM occupation_scores AS s
JOIN noc_names AS n USING (noc21_code)
WHERE s.version = 'unique' AND s.is_showcase AND s.dynamic_ratio IS NOT NULL
ORDER BY s.dynamic_ratio DESC
LIMIT 10;

-- ## Robustesse : corrélation de Spearman et métiers restés dans le top 20
SELECT comparison, scope, n_occupations, round(spearman, 3) AS spearman, top20_kept
FROM score_robustness;

-- ## Groupe témoin : part des offres du Canada en %, de janvier au dernier mois de chaque année (offres uniques, sans minimum)
WITH shares AS (
    SELECT coalesce(CAST(teer AS VARCHAR), 'Total') AS feer, group_name AS groupe,
           year, n_occupations, group_share
    FROM control_group_shares
    WHERE version = 'unique' AND variant = 'sans minimum'
),
evolution AS (  -- évolution de la part entre la 1re et la dernière année, en %
    SELECT feer, groupe, max(n_occupations) AS metiers,
           round(100 * (arg_max(group_share, year) / arg_min(group_share, year) - 1), 1) AS evol_pct
    FROM shares
    GROUP BY feer, groupe
),
pivoted AS (  -- PIVOT : une colonne par année
    PIVOT (SELECT feer, groupe, year, round(100 * group_share, 2) AS pct FROM shares)
    ON year USING first(pct)
)
SELECT * FROM pivoted JOIN evolution USING (feer, groupe)
ORDER BY feer, groupe;

-- ## Groupe témoin, contrôles : le total dans les 2 versions, sans et avec le minimum de 200 offres
WITH shares AS (
    SELECT variant, version, group_name AS groupe, year, n_occupations, group_share
    FROM control_group_shares
    WHERE teer IS NULL  -- la ligne « Total »
),
evolution AS (
    SELECT variant, version, groupe, max(n_occupations) AS metiers,
           round(100 * (arg_max(group_share, year) / arg_min(group_share, year) - 1), 1) AS evol_pct
    FROM shares
    GROUP BY variant, version, groupe
),
pivoted AS (
    PIVOT (SELECT variant, version, groupe, year, round(100 * group_share, 2) AS pct FROM shares)
    ON year USING first(pct)
)
SELECT * FROM pivoted JOIN evolution USING (variant, version, groupe)
ORDER BY variant DESC, version DESC, groupe;

-- ## Groupe témoin par mois et par flux : part (%) dans les offres du flux (offres uniques, sans minimum)
SELECT strftime(month, '%Y-%m') AS mois,
       round(100 * max(automatable_share) FILTER (WHERE flow = 'tous'), 1) AS auto_tous,
       round(100 * max(control_share) FILTER (WHERE flow = 'tous'), 1) AS temoin_tous,
       round(100 * max(automatable_share) FILTER (WHERE flow = 'directes'), 1) AS auto_directes,
       round(100 * max(control_share) FILTER (WHERE flow = 'directes'), 1) AS temoin_directes,
       round(100 * max(automatable_share) FILTER (WHERE flow = 'partenaires'), 1) AS auto_partenaires,
       round(100 * max(control_share) FILTER (WHERE flow = 'partenaires'), 1) AS temoin_partenaires,
       round(100 * max(n_postings) FILTER (WHERE flow = 'partenaires')
             / max(n_postings) FILTER (WHERE flow = 'tous'), 1) AS pct_partenaires
FROM control_group_monthly
GROUP BY month
ORDER BY month;

-- ## Effet de dose : pente de ln(dynamic_ratio) sur automation_percentile (métiers notés)
SELECT version, sample_name, n_occupations, round(slope, 5) AS slope, round(r2, 4) AS r2,
       round(t_stat, 2) AS t_stat, round(change_per_10_points, 2) AS pct_par_10_points
FROM dose_effect
ORDER BY version DESC, sample_name DESC;
