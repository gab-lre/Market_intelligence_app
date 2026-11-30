-- Offres uniques (étape 5) : la version principale des offres pour les scores.
-- On part de postings_flagged (republications.sql) et on retire :
--   1. les republications : même content_key qu'une offre publiée 1 à 60 jours plus tôt ;
--   2. les doublons exacts : même content_key ET même first_posting_date.
--      On n'en garde qu'un seul (le premier dans l'ordre ci-dessous).
-- Aucune règle spéciale pour octobre 2024 : les 46 400 « English editor »
-- identiques du 17 octobre forment un seul groupe de doublons, donc 1 offre.
-- La version de contrôle, « toutes les offres », est postings_flagged elle-même.
CREATE OR REPLACE VIEW unique_postings AS
WITH numbered AS (
    SELECT
        *,
        -- row_number() numérote 1, 2, 3… les offres de chaque groupe
        -- (même contenu, même jour). L'ordre (mois, identifiant, ville)
        -- rend le choix reproductible : c'est toujours la même offre qui reste.
        row_number() OVER (
            PARTITION BY content_key, first_posting_date
            ORDER BY month, posting_id, city
        ) AS duplicate_rank
    FROM postings_flagged
    WHERE NOT is_republication          -- 1. on retire les republications
)
SELECT * EXCLUDE (duplicate_rank)       -- on n'affiche pas la colonne de travail
FROM numbered
WHERE duplicate_rank = 1;               -- 2. une seule offre par groupe de doublons
