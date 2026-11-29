-- Republications : une offre est marquée si une offre au même content_key a
-- été publiée entre 1 et 60 jours plus tôt. On marque, on ne supprime pas.
--
-- Fonction de fenêtre plutôt qu'auto-jointure : pour chaque offre, la fenêtre
-- compte les offres du même content_key dont la date est dans les 60 jours
-- précédents, en un seul tri. Une auto-jointure comparerait chaque offre à
-- toutes celles du même contenu : pour un intitulé republié des milliers de
-- fois, cela ferait des millions de paires.
--
-- Une offre identique publiée le MÊME jour (0 jour d'écart) n'est pas marquée :
-- c'est un doublon exact, compté à part dans report.sql.
--
-- previous_posting_date : la date de l'offre précédente la plus récente dans
-- la fenêtre (NULL s'il n'y en a pas). Elle dit si cette offre est dans le
-- même mois ou dans un mois antérieur.
CREATE OR REPLACE VIEW postings_flagged AS
WITH windowed AS (
    SELECT
        *,
        max(first_posting_date) OVER (
            PARTITION BY content_key
            ORDER BY first_posting_date
            RANGE BETWEEN INTERVAL 60 DAYS PRECEDING AND INTERVAL 1 DAYS PRECEDING
        ) AS previous_posting_date
    FROM postings
)
SELECT
    *,
    first_posting_date IS NOT NULL AND previous_posting_date IS NOT NULL
        AS is_republication
FROM windowed;
