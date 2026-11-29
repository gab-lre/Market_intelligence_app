-- Schéma de la base locale data/market.duckdb (étape 3).
-- Exécuté à chaque lancement de load.py : IF NOT EXISTS ne recrée rien.

-- Une ligne = une offre d'emploi (en anglais), avec seulement les colonnes utiles.
-- Les « NA » et « *No data » des fichiers sont stockés en NULL.
CREATE TABLE IF NOT EXISTS postings (
    month              VARCHAR NOT NULL,  -- mois du fichier, 'AAAA-MM'
    posting_id         VARCHAR,           -- WIC Job Location Snapshot ID (NULL en juin-sept. 2024)
    job_title          VARCHAR,           -- Job Title (intitulé normalisé par le Guichet-Emplois)
    original_job_title VARCHAR,           -- Original Job Title (intitulé écrit par l'employeur)
    noc21_code         VARCHAR,           -- NOC21 Code : code CNP 2021, en texte pour garder les zéros
    first_posting_date DATE,              -- First Posting Date
    vacancy_count      INTEGER,           -- Vacancy Count : nombre de postes
    naics              VARCHAR,           -- NAICS : secteur (offres directes seulement)
    is_external        BOOLEAN,           -- External Indicator : vrai = site partenaire
    province           VARCHAR,           -- Province/Territory
    city               VARCHAR,           -- City
    economic_region    VARCHAR,           -- Economic  Region (2 espaces dans le fichier)
    employment_type    VARCHAR,           -- Employment Type : Full time, Part time…
    telework           VARCHAR,           -- Employment Term Telework
    salary_per         VARCHAR,           -- Salary Per : unité du salaire (Hour, Year…)
    salary_min         DOUBLE,            -- Salary Minimum, brut, dans l'unité de salary_per
    salary_max         DOUBLE,            -- Salary Maximum, brut, dans l'unité de salary_per
    content_key        VARCHAR NOT NULL,  -- empreinte md5 du contenu (voir content_key.sql)
    source_format      VARCHAR NOT NULL
        CHECK (source_format IN ('tsv_utf16', 'csv_utf8', 'csv_cp1252'))
);

-- Une ligne = un chargement réussi d'un mois (historique affiché plus tard dans l'app).
CREATE TABLE IF NOT EXISTS load_runs (
    month            VARCHAR NOT NULL,
    loaded_at        TIMESTAMP NOT NULL,  -- date et heure du chargement
    row_count        INTEGER NOT NULL,    -- lignes insérées
    source_format    VARCHAR NOT NULL,
    duration_seconds DOUBLE NOT NULL
);
