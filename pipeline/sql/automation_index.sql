-- Indice d'automatisabilité par code CNP (étape 4), à partir d'oasis_profiles.
-- Vise l'automatisation par le logiciel et l'IA (tâches de bureau répétitives),
-- pas par les robots. Inspiré de l'indice de tâches routinières d'Autor et Acemoglu.

-- 1re table : les z-scores de chaque code, pour les 11 notes de la grille.
CREATE OR REPLACE TABLE occupation_zscores AS
WITH by_code AS (
    -- Étape 1 : une ligne par code CNP, moyenne de ses sous-profils
    -- (« 14111.00 » et « 14111.01 » comptent chacun pour moitié dans 14111)
    SELECT
        noc21_code,
        count(*) AS n_profiles,                                  -- nombre de sous-profils
        avg(processing_information) AS processing_information,
        avg(documenting_information) AS documenting_information,
        avg(tasks_repetition) AS tasks_repetition,
        avg(freedom_decisions) AS freedom_decisions,
        avg(structured_work) AS structured_work,
        avg(thinking_creatively) AS thinking_creatively,
        avg(assisting_caring) AS assisting_caring,
        avg(interpersonal_relationships) AS interpersonal_relationships,
        avg(making_decisions) AS making_decisions,
        avg(physical_activities) AS physical_activities,
        avg(handling_objects) AS handling_objects,
        avg(automation_degree) AS automation_degree              -- affiché, pas dans l'indice
    FROM oasis_profiles
    GROUP BY noc21_code
)
-- Étape 2 : z-score = (valeur − moyenne) / écart-type, calculés sur tous les
-- codes OaSIS. OVER () est une fenêtre qui couvre toute la table : avg() et
-- stddev_samp() y donnent la moyenne et l'écart-type de la colonne, répétés
-- sur chaque ligne. Chaque code compte pour 1, sans pondération par les offres.
SELECT
    noc21_code,
    n_profiles,
    automation_degree,
    (processing_information - avg(processing_information) OVER ())
        / stddev_samp(processing_information) OVER () AS z_processing_information,
    (documenting_information - avg(documenting_information) OVER ())
        / stddev_samp(documenting_information) OVER () AS z_documenting_information,
    (tasks_repetition - avg(tasks_repetition) OVER ())
        / stddev_samp(tasks_repetition) OVER () AS z_tasks_repetition,
    (freedom_decisions - avg(freedom_decisions) OVER ())
        / stddev_samp(freedom_decisions) OVER () AS z_freedom_decisions,
    (structured_work - avg(structured_work) OVER ())
        / stddev_samp(structured_work) OVER () AS z_structured_work,
    (thinking_creatively - avg(thinking_creatively) OVER ())
        / stddev_samp(thinking_creatively) OVER () AS z_thinking_creatively,
    (assisting_caring - avg(assisting_caring) OVER ())
        / stddev_samp(assisting_caring) OVER () AS z_assisting_caring,
    (interpersonal_relationships - avg(interpersonal_relationships) OVER ())
        / stddev_samp(interpersonal_relationships) OVER () AS z_interpersonal_relationships,
    (making_decisions - avg(making_decisions) OVER ())
        / stddev_samp(making_decisions) OVER () AS z_making_decisions,
    (physical_activities - avg(physical_activities) OVER ())
        / stddev_samp(physical_activities) OVER () AS z_physical_activities,
    (handling_objects - avg(handling_objects) OVER ())
        / stddev_samp(handling_objects) OVER () AS z_handling_objects
FROM by_code;

-- 2e table : les 3 groupes, l'indice et son rang centile.
CREATE OR REPLACE TABLE occupations AS
WITH groups AS (
    SELECT
        noc21_code,
        n_profiles,
        automation_degree,
        -- Étape 3 : routinier cognitif (RC). La liberté de décider et de fixer
        -- ses priorités vont dans le sens inverse, d'où le signe moins
        (z_processing_information + z_documenting_information + z_tasks_repetition
         - z_freedom_decisions - z_structured_work) / 5 AS rc,
        -- Étape 4 : non routinier (NR) : créativité, soin, relations, décisions
        (z_thinking_creatively + z_assisting_caring + z_interpersonal_relationships
         + z_making_decisions) / 4 AS nr,
        -- Étape 5 : manuel (MA) : activité physique, manipulation d'objets
        (z_physical_activities + z_handling_objects) / 2 AS ma,
        -- Condition d'entrée dans la vitrine : un métier de la grande catégorie 1
        -- de la CNP (« Affaires, finance et administration », tout le travail de
        -- bureau) OU qui traite et consigne plus d'information que la moyenne.
        -- Écarte le routinier non cognitif (caissiers, manœuvres d'usine), que RC
        -- seul ne distingue pas. La catégorie 1 évite que les notes entières
        -- d'OaSIS écartent de justesse des métiers de bureau (réceptionnistes)
        left(noc21_code, 1) = '1'
            OR (z_processing_information + z_documenting_information) / 2 > 0
            AS is_information_work
    FROM occupation_zscores
)
SELECT
    groups.noc21_code,
    noc_names.noc21_name,
    CAST(substr(groups.noc21_code, 2, 1) AS INTEGER) AS teer,  -- 2e chiffre du code
    n_profiles,
    rc,
    nr,
    ma,
    automation_degree,
    is_information_work,
    -- Étape 6 : l'indice. Le non routinier et le manuel protègent du logiciel
    rc - 0.5 * nr - 0.5 * ma AS automation_index,
    -- percent_rank() = (rang − 1) / (nombre de codes − 1) : 0 pour le dernier,
    -- 100 pour le premier
    round(100 * percent_rank() OVER (ORDER BY rc - 0.5 * nr - 0.5 * ma), 1)
        AS automation_percentile
FROM groups
LEFT JOIN noc_names USING (noc21_code);
