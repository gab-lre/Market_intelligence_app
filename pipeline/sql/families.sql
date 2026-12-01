-- Les familles de tâches des métiers de la vitrine (étape 11). Lancé par families.py,
-- après scores.py. Il lit oasis_activities (créée par families.py), occupation_scores,
-- unique_postings et score_periods.
--
-- Règle : la famille d'un métier est sa sous-grande catégorie de la CNP (les 2 premiers
-- chiffres du code), comme à l'étape 4 où l'on s'appuie sur la classification officielle
-- plutôt que sur un réglage. Une catégorie qui a moins de 3 métiers dans la vitrine va
-- dans « Autres ». Chaque famille est ensuite DÉCRITE par les 3 activités OaSIS où ses
-- métiers se distinguent le plus des 516 codes.

-- 1. Les libellés français des familles. families.py s'arrête si une famille n'en a pas :
--    une nouvelle famille doit être nommée par une personne, jamais au hasard.
CREATE OR REPLACE TABLE family_labels AS
SELECT * FROM (VALUES
    ('11', 'Professionnels de la finance et des affaires'),
    ('12', 'Administration et finance spécialisées'),
    ('13', 'Adjoints administratifs et logistique'),
    ('14', 'Soutien administratif et logistique'),
    ('21', 'Professionnels des sciences et de l''informatique'),
    ('22', 'Techniciens des sciences et du génie'),
    ('41', 'Professionnels du droit, de l''enseignement et des services publics'),
    ('autres', 'Autres métiers')
) AS t(family_code, family_label);

-- 2. Les libellés français des 39 activités de travail d'OaSIS.
CREATE OR REPLACE TABLE activity_labels AS
SELECT * FROM (VALUES
    ('Estimating Quantifiable Characteristics', 'l''estimation de quantités et de coûts'),
    ('Getting Information', 'la recherche d''information'),
    ('Identifying Objects, Actions and Events', 'l''identification d''objets et d''événements'),
    ('Inspecting Equipment, Structures or Material', 'l''inspection d''équipements'),
    ('Monitoring Processes, Materials or Systems', 'la surveillance de procédés'),
    ('Controlling Machines and Processes', 'la conduite de machines'),
    ('Developing Technical Instructions', 'la rédaction d''instructions techniques'),
    ('Documenting and Recording Information', 'la consignation d''information'),
    ('Electronic Maintenance', 'l''entretien électronique'),
    ('Handling and Manipulating Objects', 'la manipulation d''objets'),
    ('Managing Resources', 'la gestion des ressources'),
    ('Mechanical Maintenance', 'l''entretien mécanique'),
    ('Operating Vehicles, Mechanized Devices or Equipment', 'la conduite de véhicules'),
    ('Performing Physical Activities', 'l''effort physique'),
    ('Processing Information', 'le traitement de l''information'),
    ('Analyzing Data or Information', 'l''analyse de données'),
    ('Setting Objectives and Formulating Strategies', 'la définition d''objectifs et de stratégies'),
    ('Evaluating', 'l''évaluation de la conformité'),
    ('Judging Quality', 'le contrôle de la qualité'),
    ('Making Decisions', 'la prise de décision'),
    ('Planning and Organizing', 'la planification'),
    ('Scheduling Work and Activities', 'l''organisation des horaires'),
    ('Thinking Creatively', 'la créativité'),
    ('Updating and Applying Knowledge', 'la mise à jour des connaissances'),
    ('Assisting and Caring for Others', 'l''aide et les soins'),
    ('Coaching and Developing Others', 'l''accompagnement'),
    ('Communicating with Persons Outside Organization', 'les échanges avec l''extérieur'),
    ('Communicating with Coworkers', 'les échanges entre collègues'),
    ('Coordinating the Work and Activities of Others', 'la coordination'),
    ('Establishing and Maintaining Interpersonal Relationships', 'les relations interpersonnelles'),
    ('Interpreting the Meaning of Information for Others', 'l''explication d''information'),
    ('Performing for or Working Directly with the Public', 'le service au public'),
    ('Providing Consultation and Advice', 'le conseil'),
    ('Resolving Conflicts and Negotiating with Others', 'la négociation'),
    ('Selling or Influencing Others', 'la vente et la persuasion'),
    ('Staffing', 'le recrutement'),
    ('Supervising Subordinates', 'la supervision'),
    ('Team Building', 'la cohésion d''équipe'),
    ('Training and Teaching', 'la formation')
) AS t(activity, activity_label);

-- 3. Le z-score de chaque activité pour chaque code : (note − moyenne) / écart-type,
--    calculés sur les 516 codes OaSIS, comme pour l'indice. z = +1 : le métier fait
--    cette activité nettement plus que la moyenne des métiers.
CREATE OR REPLACE TABLE activity_zscores AS
SELECT noc21_code, activity,
       -- nullif : si toutes les notes sont égales (écart-type nul), z est NULL et non NaN,
       -- que DuckDB trierait au-dessus de toutes les valeurs.
       (score - avg(score) OVER w) / nullif(stddev_samp(score) OVER w, 0) AS z
FROM oasis_activities
WINDOW w AS (PARTITION BY activity);  -- une moyenne et un écart-type par activité

-- 4. La famille de chaque métier de la vitrine (version principale 'unique').
CREATE OR REPLACE TABLE occupation_families AS
WITH showcase AS (
    SELECT noc21_code, left(noc21_code, 2) AS group_code
    FROM occupation_scores
    WHERE version = 'unique' AND is_showcase
),
group_sizes AS (  -- nombre de métiers de la vitrine dans chaque sous-grande catégorie
    SELECT group_code, count(*) AS n FROM showcase GROUP BY group_code
)
SELECT s.noc21_code,
       CASE WHEN g.n >= 3 THEN s.group_code ELSE 'autres' END AS family_code
FROM showcase AS s
JOIN group_sizes AS g USING (group_code);

-- 5. Les chiffres et les 3 activités caractéristiques de chaque famille.
CREATE OR REPLACE TABLE task_families AS
WITH totals AS (
    -- Les offres uniques du Canada sur les 3 derniers mois et les mêmes mois un an
    -- plus tôt : le dénominateur de la part de la famille (comme dans scores.sql).
    SELECT count(*) FILTER (WHERE p.period = 'recent_3m') AS total_3m,
           count(*) FILTER (WHERE p.period = 'prev_3m') AS total_prev_3m
    FROM unique_postings AS u
    JOIN score_periods AS p
      ON u.first_posting_date >= p.start_date AND u.first_posting_date < p.end_date
),
members AS (
    SELECT f.family_code, s.*
    FROM occupation_families AS f
    JOIN occupation_scores AS s ON s.noc21_code = f.noc21_code AND s.version = 'unique'
),
figures AS (
    SELECT family_code,
           count(*) AS n_occupations,
           sum(n_postings_12m) AS n_postings_12m,
           sum(demand_share) AS demand_share,              -- part des offres du Canada, 12 mois
           count(*) FILTER (WHERE dynamic_ratio > 1) AS n_rising,
           count(*) FILTER (WHERE dynamic_ratio < 1) AS n_falling,
           count(*) FILTER (WHERE dynamic_ratio IS NULL) AS n_without_dynamic,
           sum(n_postings_3m) AS n_postings_3m,
           sum(n_postings_prev_3m) AS n_postings_prev_3m
    FROM members
    GROUP BY family_code
),
activities AS (
    -- La moyenne des z-scores des métiers de la famille, pour chaque activité,
    -- puis le rang : 1 = l'activité où la famille se distingue le plus.
    SELECT f.family_code, z.activity, avg(z.z) AS z,
           row_number() OVER (PARTITION BY f.family_code ORDER BY avg(z.z) DESC NULLS LAST, z.activity) AS rank
    FROM occupation_families AS f
    JOIN activity_zscores AS z USING (noc21_code)
    WHERE f.family_code <> 'autres'  -- un groupe hétérogène n'a pas de tâches communes
    GROUP BY f.family_code, z.activity
),
top3 AS (
    SELECT a.family_code,
           max(l.activity_label) FILTER (WHERE a.rank = 1) AS activity_1,
           max(l.activity_label) FILTER (WHERE a.rank = 2) AS activity_2,
           max(l.activity_label) FILTER (WHERE a.rank = 3) AS activity_3
    FROM activities AS a
    JOIN activity_labels AS l USING (activity)
    WHERE a.rank <= 3
    GROUP BY a.family_code
)
SELECT f.family_code, l.family_label, f.n_occupations, f.n_postings_12m, f.demand_share,
       -- Même règle que la Dynamique d'un métier : NULL sous 30 offres sur l'une des 2 périodes.
       CASE WHEN f.n_postings_3m >= 30 AND f.n_postings_prev_3m >= 30
            THEN (f.n_postings_3m / t.total_3m) / (f.n_postings_prev_3m / t.total_prev_3m)
       END AS dynamic_ratio,
       f.n_rising, f.n_falling, f.n_without_dynamic,
       a.activity_1, a.activity_2, a.activity_3
FROM figures AS f
CROSS JOIN totals AS t
LEFT JOIN family_labels AS l USING (family_code)
LEFT JOIN top3 AS a USING (family_code);
