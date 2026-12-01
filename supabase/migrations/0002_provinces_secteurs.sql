-- Migration 0002 : les provinces et les secteurs de la fiche d'un métier (étape 9).
-- À coller dans l'éditeur SQL de Supabase, APRÈS la 0001 (qui n'est jamais modifiée).
-- Relançable sans risque : IF NOT EXISTS, et ne touche à aucune autre table.
-- Ne contient que des agrégats sur les 12 derniers mois (offres uniques) : aucune offre, aucune ville.

-- 13. Les offres d'un métier par province, sur les 12 derniers mois.
create table if not exists mi_occupation_provinces (
  noc21_code            text not null references mi_occupations (noc21_code),
  province              text not null,           -- nom anglais, ex. 'Ontario', 'Québec'
  n_postings            bigint not null,         -- offres uniques du métier dans la province
  primary key (noc21_code, province)
);

-- 14. Les offres d'un métier par secteur (SCIAN), sur les 12 derniers mois.
-- Seulement les offres directes : les sites partenaires ne donnent jamais le secteur.
create table if not exists mi_occupation_sectors (
  noc21_code            text not null references mi_occupations (noc21_code),
  sector                text not null,           -- secteur SCIAN en toutes lettres, ex. 'Construction'
  n_postings            bigint not null,         -- offres directes uniques du métier dans ce secteur
  primary key (noc21_code, sector)
);

-- Sécurité : la même règle que pour les 12 tables de la 0001 (lecture publique, aucune écriture).
do $$
declare
  t text;  -- nom de la table en cours
begin
  foreach t in array array['mi_occupation_provinces', 'mi_occupation_sectors'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "lecture publique" on %I', t);
    execute format('create policy "lecture publique" on %I for select to anon, authenticated using (true)', t);
    execute format('revoke insert, update, delete, truncate on %I from anon, authenticated', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop;
end
$$;
