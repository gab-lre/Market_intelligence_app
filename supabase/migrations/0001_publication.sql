-- Migration 0001 : les tables publiées dans Supabase (étape 6).
-- Seule source de vérité du schéma en ligne. À coller dans l'éditeur SQL de Supabase.
-- Ne contient que des agrégats : aucune offre, aucune ville, aucun intitulé d'origine.
-- Relançable sans risque : IF NOT EXISTS partout, et ne touche à aucune autre table.
-- Les tables sont créées dans le schéma public (le seul exposé par l'API de Supabase),
-- avec le préfixe mi_ (Market Intelligence) pour ne pas se mélanger aux futures tables de l'app.
-- Les mois sont écrits en texte 'AAAA-MM' (comme dans DuckDB) : ils se trient dans le bon ordre.

-- 1. Un métier (code CNP 2021) par ligne, avec son indice d'automatisabilité (étape 4).
create table if not exists mi_occupations (
  noc21_code            text primary key,        -- code CNP à 5 chiffres, ex. '14100'
  noc21_name            text not null,           -- nom anglais du métier
  teer                  smallint not null,       -- FEER : 2e chiffre du code (0 à 5)
  broad_category        smallint not null,       -- grande catégorie : 1er chiffre du code
  automation_index      double precision,        -- indice = RC − 0,5 × NR − 0,5 × MA
  automation_percentile double precision,        -- centile de l'indice parmi les 516 codes (0 à 100)
  rc                    double precision,        -- groupe routinier cognitif (z-score moyen)
  nr                    double precision,        -- groupe non routinier
  ma                    double precision,        -- groupe manuel
  automation_degree     double precision,        -- automatisation déjà présente (affichée, hors indice)
  is_information_work   boolean not null,        -- condition d'entrée dans la vitrine
  is_showcase           boolean not null         -- dans la vitrine (version principale 'unique')
);

-- 2. Les mesures et les scores d'un métier, pour chacune des 2 versions des offres (étape 5).
create table if not exists mi_occupation_scores (
  noc21_code            text not null references mi_occupations (noc21_code),  -- le métier
  version               text not null check (version in ('unique', 'all')),    -- offres uniques ou toutes
  n_postings_12m        bigint,                  -- offres des 12 derniers mois
  n_postings_3m         bigint,                  -- offres des 3 derniers mois
  n_postings_prev_3m    bigint,                  -- offres des mêmes 3 mois un an plus tôt
  demand_share          double precision,        -- Demande : part des offres du Canada sur 12 mois
  dynamic_ratio         double precision,        -- Dynamique : part sur 3 mois ÷ part un an plus tôt
  wage_median_12m       double precision,        -- salaire horaire médian, 12 derniers mois
  wage_median_prev_12m  double precision,        -- salaire horaire médian, 12 mois précédents
  wage_change           double precision,        -- Tension : variation du salaire, calculée par unité
  n_wage_units          bigint,                  -- nombre d'unités de salaire (heure, année…) retenues
  demand_score          double precision,        -- les 4 scores, en rang centile de 0 à 100
  dynamic_score         double precision,
  tension_score         double precision,
  automation_score      double precision,
  overall_score         double precision,        -- score général ; NULL si le métier est non classé
  n_scores              smallint,                -- nombre de scores disponibles (0 à 4)
  is_scored             boolean not null,        -- au moins 200 offres uniques sur 12 mois
  is_showcase           boolean not null,        -- dans la vitrine pour cette version
  unranked_reason       text,                    -- pourquoi le métier est non classé
  primary key (noc21_code, version)              -- une ligne par métier et par version
);

-- 3. La courbe de la fiche : un métier × un mois, y compris les mois à 0 offre.
create table if not exists mi_occupation_monthly (
  noc21_code            text not null references mi_occupations (noc21_code),
  month                 text not null,           -- 'AAAA-MM'
  n_postings_unique     bigint not null,         -- offres uniques du mois
  share_unique          double precision,        -- part dans les offres uniques du Canada ce mois-là
  n_postings_all        bigint not null,         -- toutes les offres du mois
  share_all             double precision,        -- part dans toutes les offres du Canada
  wage_median           double precision,        -- salaire horaire médian (offres uniques)
  n_wages               bigint not null,         -- nombre de salaires derrière cette médiane
  primary key (noc21_code, month)
);

-- 4. Les exemples de la fiche : les 5 intitulés les plus fréquents sur 12 mois (offres uniques).
create table if not exists mi_occupation_titles (
  noc21_code            text not null references mi_occupations (noc21_code),
  rank                  smallint not null check (rank between 1 and 5),  -- 1 = le plus fréquent
  job_title             text not null,           -- intitulé normalisé du Guichet-Emplois
  n_postings            bigint not null,         -- nombre d'offres avec cet intitulé
  primary key (noc21_code, rank)
);

-- 5. Comparaison avec le groupe témoin, par année (janvier à octobre) et par FEER.
create table if not exists mi_group_shares_yearly (
  version               text not null,           -- 'unique' ou 'all'
  variant               text not null,           -- 'sans minimum' ou 'minimum 200'
  feer                  text not null,           -- '0' à '4', ou 'toutes' pour le total
  group_name            text not null,           -- 'automatisable' ou 'témoin'
  year                  smallint not null,
  n_occupations         bigint,                  -- nombre de métiers du groupe
  n_postings            bigint,                  -- offres du groupe
  group_share           double precision,        -- part du groupe dans les offres du Canada
  primary key (version, variant, feer, group_name, year)
);

-- 6. Comparaison avec le groupe témoin, par mois et par flux (offres uniques).
create table if not exists mi_group_shares_monthly (
  month                 text not null,           -- 'AAAA-MM'
  flow                  text not null,           -- 'tous', 'directes' ou 'partenaires'
  n_postings            bigint,                  -- offres du flux ce mois-là
  automatable_share     double precision,        -- part du groupe automatisable dans le flux
  control_share         double precision,        -- part du groupe témoin dans le flux
  primary key (month, flow)
);

-- 7. Les jeux de poids du score général (page Méthode).
create table if not exists mi_score_weights (
  weight_set            text primary key,        -- 'equal', 'automation_40', 'demand_dynamic'
  label                 text,                    -- libellé lisible
  demand                double precision,        -- les 4 poids (somme = 1)
  dynamic               double precision,
  tension               double precision,
  automation            double precision,
  is_main               boolean not null         -- le jeu utilisé dans l'app
);

-- 8. Les tests de robustesse du classement (page Méthode).
create table if not exists mi_score_robustness (
  comparison            text not null,           -- ce qu'on change (poids ou version)
  scope                 text not null,           -- 'Métiers notés' ou 'Vitrine'
  n_occupations         bigint,
  spearman              double precision,        -- corrélation de rang avec le classement principal
  top20_kept            bigint,                  -- métiers restés dans le top 20
  primary key (comparison, scope)
);

-- 9. L'effet de dose : la Dynamique selon le centile d'automatisabilité (page Méthode).
create table if not exists mi_dose_effect (
  version               text not null,
  sample_name           text not null,           -- avec ou sans la grande catégorie 1
  n_occupations         bigint,
  slope                 double precision,        -- pente de la régression
  r2                    double precision,
  t_stat                double precision,        -- |t| > 2 : effet significatif
  change_per_10_points  double precision,        -- variation (%) du ratio pour +10 points de centile
  primary key (version, sample_name)
);

-- 10. Les fenêtres de calcul des scores (page Méthode).
create table if not exists mi_score_periods (
  period                text primary key,        -- 'recent_12m', 'prev_12m', 'recent_3m', 'prev_3m'
  start_month           text not null,           -- premier mois inclus, 'AAAA-MM'
  end_month             text not null            -- dernier mois inclus, 'AAAA-MM'
);

-- 11. L'historique des chargements (page Sources).
create table if not exists mi_load_runs (
  month                 text not null,           -- mois chargé, 'AAAA-MM'
  loaded_at             timestamp not null,      -- date et heure du chargement (heure du Mac)
  row_count             integer,                 -- offres chargées
  source_format         text,                    -- 'tsv_utf16', 'csv_utf8' ou 'csv_cp1252'
  duration_seconds      double precision,
  primary key (month, loaded_at)
);

-- 12. La publication elle-même : une seule ligne.
create table if not exists mi_publication (
  id                    smallint primary key default 1 check (id = 1),  -- force une ligne unique
  published_at          timestamptz not null,    -- date de la publication
  first_month           text not null,           -- premier mois des données
  last_month            text not null,           -- dernier mois des données
  n_months              integer not null,
  n_postings_all        bigint not null,         -- toutes les offres analysées
  n_postings_unique     bigint not null          -- offres uniques (sans republications)
);

-- Sécurité : la RLS (Row Level Security) sur chaque table mi_.
-- Avec la RLS, la clé publique (anon) ne peut rien faire sans une règle (policy) explicite.
-- On ajoute une seule règle : tout le monde peut lire. Aucune règle d'écriture.
-- Le script de publication se connecte avec le mot de passe de la base (rôle postgres),
-- qui n'est pas soumis à la RLS : c'est le seul à pouvoir écrire.
do $$
declare
  t text;  -- nom de la table en cours
begin
  foreach t in array array[
    'mi_occupations', 'mi_occupation_scores', 'mi_occupation_monthly', 'mi_occupation_titles',
    'mi_group_shares_yearly', 'mi_group_shares_monthly', 'mi_score_weights',
    'mi_score_robustness', 'mi_dose_effect', 'mi_score_periods', 'mi_load_runs', 'mi_publication'
  ] loop
    -- Active le verrou RLS sur la table
    execute format('alter table %I enable row level security', t);
    -- Recrée la règle de lecture (drop puis create : CREATE POLICY n'a pas de IF NOT EXISTS)
    execute format('drop policy if exists "lecture publique" on %I', t);
    execute format('create policy "lecture publique" on %I for select to anon, authenticated using (true)', t);
    -- Double sécurité : retire les droits d'écriture des rôles de l'API, ne laisse que la lecture
    execute format('revoke insert, update, delete, truncate on %I from anon, authenticated', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop;
end
$$;
