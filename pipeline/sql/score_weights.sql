-- Poids du score général (étape 5). Une ligne par jeu de poids, en %.
-- Le jeu principal (is_main) donne overall_score ; les autres servent au test
-- de sensibilité. Stockés dans une table pour être affichés sur la page Méthode.
CREATE OR REPLACE TABLE score_weights (
    weight_set VARCHAR PRIMARY KEY,  -- nom court du jeu de poids
    label VARCHAR,                   -- description lisible
    demand DOUBLE,                   -- poids de la Demande
    dynamic DOUBLE,                  -- poids de la Dynamique
    tension DOUBLE,                  -- poids de la Tension
    automation DOUBLE,               -- poids de l'Automatisabilité
    is_main BOOLEAN                  -- vrai pour le seul jeu utilisé dans overall_score
);

INSERT INTO score_weights VALUES
    ('equal', '25 % chacun', 25, 25, 25, 25, true),
    ('automation_40', 'Automatisabilité à 40 %, les autres à 20 %', 20, 20, 20, 40, false),
    ('demand_dynamic', 'Demande et Dynamique à 35 %, Tension à 10 %, Automatisabilité à 20 %',
     35, 35, 10, 20, false);
