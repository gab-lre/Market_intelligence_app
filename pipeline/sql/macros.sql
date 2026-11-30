-- Macros (fonctions SQL réutilisables) du chargement, exécutées par load.py.

-- clean_value : « NA », « *No data » et le vide deviennent NULL ; sinon,
-- la valeur sans espaces autour.
CREATE OR REPLACE MACRO clean_value(value) AS
    CASE WHEN trim(value) IN ('NA', '*No data', '') THEN NULL ELSE trim(value) END;

-- parse_date : deux formats explicites, jamais de détection automatique.
-- « 2024/05/02 » (TSV) ou « 2024-06-13 » (CSV de 2024) ; sinon NULL.
CREATE OR REPLACE MACRO parse_date(value) AS
    CAST(coalesce(try_strptime(value, '%Y/%m/%d'),
                  try_strptime(value, '%Y-%m-%d')) AS DATE);

-- Clé de contenu d'une offre : sert à repérer les republications.
-- Deux offres ont la même clé si elles ont le même intitulé, le même CNP,
-- la même ville et le même salaire, après normalisation du texte.

-- normalize_text : minuscules, accents retirés, espaces en trop supprimés.
-- « Cuisinier  en Chef » et « cuisinier en chef » deviennent identiques.
CREATE OR REPLACE MACRO normalize_text(value) AS
    regexp_replace(trim(strip_accents(lower(value))), '\s+', ' ', 'g');

-- content_key : empreinte md5 des 8 champs, séparés par « | ».
-- Une valeur NULL devient un texte vide : sans coalesce, concat_ws sauterait
-- le champ et décalerait les suivants. Les salaires sont des DOUBLE :
-- « 20 » et « 20.00 » dans le fichier donnent donc la même clé.
CREATE OR REPLACE MACRO content_key(
    job_title, original_job_title, noc21_code, city, province,
    salary_min, salary_max, salary_per
) AS md5(concat_ws('|',
    coalesce(normalize_text(job_title), ''),
    coalesce(normalize_text(original_job_title), ''),
    coalesce(normalize_text(noc21_code), ''),
    coalesce(normalize_text(city), ''),
    coalesce(normalize_text(province), ''),
    coalesce(CAST(salary_min AS VARCHAR), ''),
    coalesce(CAST(salary_max AS VARCHAR), ''),
    coalesce(normalize_text(salary_per), '')
));

-- Salaire horaire (étape 5). salary_min et salary_max mélangent les unités :
-- on convertit tout en dollars de l'heure, sur une base de 37,5 h par semaine
-- et 52 semaines par an, soit 1 950 h par an.

-- hourly_wage_raw : la conversion seule, sans bornes.
-- Le salaire de l'offre = le milieu de la fourchette (min + max) / 2, ou
-- salary_min seul si salary_max est vide (coalesce prend la 1re valeur non NULL).
-- Une unité vide ou inconnue donne NULL : on ne devine jamais l'unité.
CREATE OR REPLACE MACRO hourly_wage_raw(salary_min, salary_max, salary_per) AS
    (salary_min + coalesce(salary_max, salary_min)) / 2
    / CASE salary_per
          WHEN 'Hour' THEN 1             -- déjà un taux horaire
          WHEN 'Day' THEN 7.5            -- une journée de 7,5 h
          WHEN 'Week' THEN 37.5          -- une semaine de 37,5 h
          WHEN 'Bi-weekly' THEN 75       -- 2 semaines, soit 75 h
          WHEN 'Month' THEN 1950.0 / 12  -- × 12 mois ÷ 1 950 h, soit ÷ 162,5 h
          WHEN 'Year' THEN 1950          -- 37,5 h × 52 semaines
      END;                               -- autre valeur ou NULL : division par NULL = NULL

-- hourly_wage : la conversion, puis les valeurs aberrantes deviennent NULL.
-- Sous 15 $/h (environ le salaire minimum le plus bas du Canada) ou au-dessus
-- de 200 $/h, c'est presque toujours une erreur d'unité (un salaire annuel
-- saisi « par heure », ou l'inverse). Ces offres comptent dans les parts,
-- mais pas dans les médianes de salaire.
CREATE OR REPLACE MACRO hourly_wage(salary_min, salary_max, salary_per) AS
    CASE WHEN hourly_wage_raw(salary_min, salary_max, salary_per) BETWEEN 15 AND 200
         THEN hourly_wage_raw(salary_min, salary_max, salary_per) END;
