-- Migration 0003 : les familles de tâches des métiers de la vitrine (étape 11).
-- À coller dans l'éditeur SQL de Supabase, APRÈS la 0001 et la 0002 (jamais modifiées).
-- Relançable sans risque : IF NOT EXISTS, et ne touche à aucune autre table.
-- Ne contient que des agrégats : aucune offre.

-- 15. Une famille de tâches par ligne : ses chiffres et ses 3 activités OaSIS caractéristiques.
create table if not exists mi_task_families (
  family_code           text primary key,        -- sous-grande catégorie CNP ('14'), ou 'autres'
  family_label          text not null,           -- libellé français, ex. 'Soutien administratif et logistique'
  n_occupations         integer not null,        -- métiers de la vitrine dans la famille
  n_postings_12m        bigint not null,         -- offres uniques des 12 derniers mois
  demand_share          double precision,        -- part des offres du Canada sur 12 mois
  dynamic_ratio         double precision,        -- part sur 3 mois ÷ part un an plus tôt ; NULL sous 30 offres
  n_rising              integer not null,        -- métiers dont la part monte (ratio > 1)
  n_falling             integer not null,        -- métiers dont la part baisse (ratio < 1)
  n_without_dynamic     integer not null,        -- métiers sans Dynamique (moins de 30 offres)
  activity_1            text,                    -- les 3 activités OaSIS où la famille se distingue
  activity_2            text,                    -- le plus (NULL pour 'autres', qui est hétérogène)
  activity_3            text
);

-- 16. La famille de chaque métier de la vitrine.
create table if not exists mi_occupation_families (
  noc21_code            text primary key references mi_occupations (noc21_code),
  family_code           text not null references mi_task_families (family_code)
);

-- Sécurité : la même règle que pour les tables de la 0001 et de la 0002 (lecture publique, aucune écriture).
do $$
declare
  t text;  -- nom de la table en cours
begin
  foreach t in array array['mi_task_families', 'mi_occupation_families'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "lecture publique" on %I', t);
    execute format('create policy "lecture publique" on %I for select to anon, authenticated using (true)', t);
    execute format('revoke insert, update, delete, truncate on %I from anon, authenticated', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop;
end
$$;
