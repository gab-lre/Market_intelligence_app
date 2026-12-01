"""Tests de pipeline/publish.py et de publish.sql, sans réseau, sur une mini-base en mémoire."""

import re

import duckdb
import pytest

import families
import publish
from load import ROOT, connect
from scores import compute_scores
from test_scores import INSERT_POSTINGS, OCCUPATIONS

MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))  # 0001, puis 0002…
POSTING_COLUMNS = {"posting_id", "city", "original_job_title"}  # colonnes de niveau offre
FAKE_URL = "postgresql://postgres.abcd:Sup3r-Secret@aws-0-ca-central-1.pooler.supabase.com:5432/postgres"


@pytest.fixture
def con():
    """Mini-base de l'étape 5 (4 métiers, 24 mois), complétée, scores et vues de publication prêts."""
    con = connect(":memory:")
    con.execute("CREATE TABLE occupations (noc21_code VARCHAR, teer INTEGER, "
                "automation_percentile DOUBLE, automation_index DOUBLE, "
                "is_information_work BOOLEAN)")
    con.executemany("INSERT INTO occupations VALUES (?, ?, ?, ?, ?)", OCCUPATIONS)
    # Colonnes de l'étape 4 qui ne servent pas aux scores, mais qui sont publiées
    for column in ["noc21_name VARCHAR", "rc DOUBLE", "nr DOUBLE", "ma DOUBLE",
                   "automation_degree DOUBLE"]:
        con.execute(f"ALTER TABLE occupations ADD COLUMN {column}")
    con.execute("UPDATE occupations SET noc21_name = 'Name ' || noc21_code")
    con.execute("CREATE TABLE noc_names AS SELECT noc21_code, noc21_name, "
                "CAST(left(noc21_code, 1) AS INTEGER) AS broad_category FROM occupations")
    con.execute(INSERT_POSTINGS)
    compute_scores(con)
    # Familles (étape 11) : une note OaSIS par code et par activité suffit à la mini-base
    con.execute("CREATE TABLE oasis_activities AS SELECT noc21_code, a.activity, "
                "CAST(length(noc21_code || a.activity) % 5 AS DOUBLE) AS score "
                "FROM occupations, (SELECT activity FROM (VALUES ('Processing Information'), "
                "('Thinking Creatively')) AS t(activity)) AS a")
    families.compute_families(con)
    publish.build_views(con)
    return con


def migration_columns():
    """Les colonnes de chaque table, lues en exécutant les CREATE TABLE des migrations, dans l'ordre."""
    sql = "\n".join(path.read_text(encoding="utf-8") for path in MIGRATIONS)
    statements = re.findall(r"create table if not exists .*?\n\);", sql, re.S)
    db = duckdb.connect()
    for statement in statements:
        db.execute(statement)
    rows = db.execute("SELECT table_name, column_name FROM information_schema.columns "
                      "ORDER BY table_name, ordinal_position").fetchall()
    columns = {}
    for table, column in rows:
        columns.setdefault(table, []).append(column)
    return columns


def view_columns(con, table):
    return [row[0] for row in con.execute(f"DESCRIBE publish_{table}").fetchall()]


def test_views_have_exactly_the_migration_columns(con):
    expected = migration_columns()
    assert sorted(expected) == sorted(publish.TABLES)  # mêmes 16 tables des deux côtés
    for table in publish.TABLES:
        # même noms ET même ordre : l'INSERT en ligne est positionnel
        assert view_columns(con, table) == expected[table], table


def test_no_posting_level_column_is_published(con):
    for table, columns in migration_columns().items():
        assert not POSTING_COLUMNS & set(columns), table
    for table in publish.TABLES:
        assert not POSTING_COLUMNS & set(view_columns(con, table)), table


def test_monthly_has_every_occupation_and_month_and_titles_are_top_5(con):
    n_months = con.execute("SELECT count(DISTINCT month) FROM postings").fetchone()[0]
    rows, keys = con.execute("SELECT count(*), count(DISTINCT (noc21_code, month)) "
                             "FROM publish_mi_occupation_monthly").fetchone()
    assert rows == keys == len(OCCUPATIONS) * n_months  # 4 × 24, une seule ligne par clé
    assert con.execute("SELECT max(rank) FROM publish_mi_occupation_titles").fetchone()[0] <= 5
    shares = con.execute("SELECT sum(share_all) FROM publish_mi_occupation_monthly "
                         "WHERE month = '2026-10'").fetchone()[0]
    assert shares == pytest.approx(1.0)  # les 4 métiers font tout le Canada de la mini-base


def test_provinces_and_sectors_add_up(con):
    # La mini-base n'a ni province ni secteur : on en donne, comme dans les vraies données
    # (secteur pour les offres directes seulement). Les vues se recalculent à chaque lecture.
    con.execute("UPDATE postings SET province = CASE WHEN hash(posting_id) % 3 = 0 "
                "THEN 'Ontario' ELSE 'Québec' END, is_external = hash(posting_id) % 2 = 0")
    con.execute("UPDATE postings SET naics = CASE WHEN hash(posting_id) % 5 = 0 "
                "THEN 'Construction' ELSE 'Retail trade' END WHERE NOT is_external")
    # Somme des provinces d'un métier = ses offres uniques sur 12 mois (score Demande)
    gaps = con.execute("""
        SELECT count(*) FROM occupation_scores AS s
        LEFT JOIN (SELECT noc21_code, sum(n_postings) AS n
                   FROM publish_mi_occupation_provinces GROUP BY ALL) AS p USING (noc21_code)
        WHERE s.version = 'unique' AND coalesce(p.n, 0) <> s.n_postings_12m""").fetchone()[0]
    assert gaps == 0
    # Somme des secteurs d'un métier = ses offres DIRECTES sur 12 mois, et jamais plus
    sectors, direct, total = con.execute("""
        SELECT (SELECT sum(n_postings) FROM publish_mi_occupation_sectors),
               count(*) FILTER (WHERE NOT is_external), count(*)
        FROM recent_12m_postings""").fetchone()
    assert sectors == direct
    assert 0 < direct < total  # la mini-base a bien des offres directes ET des partenaires


def test_dry_run_writes_the_files_without_any_connection(con, tmp_path, monkeypatch):
    def forbidden(*args):
        raise AssertionError("--dry-run ne doit ouvrir aucune connexion")
    monkeypatch.setattr(publish, "attach_supabase", forbidden)
    publish.dry_run(con, tmp_path)
    assert sorted(p.name for p in tmp_path.iterdir()) == sorted(f"{t}.csv" for t in publish.TABLES)
    loaded = con.execute(f"SELECT count(*) FROM read_csv('{tmp_path}/mi_occupations.csv')")
    assert loaded.fetchone()[0] == len(OCCUPATIONS)
    attached = con.execute("SELECT count(*) FROM duckdb_databases() "
                           "WHERE database_name = ?", [publish.REMOTE]).fetchone()[0]
    assert attached == 0


def test_connection_error_never_shows_the_password(con, monkeypatch, capsys):
    def failing_attach(con, url):  # une erreur qui recopie toute l'URL, comme certains pilotes
        raise duckdb.IOException(f"Unable to connect to {url}: password authentication failed")
    monkeypatch.setattr(publish, "attach_supabase", failing_attach)
    with pytest.raises(SystemExit) as exit_info:
        publish.publish_online(con, FAKE_URL)
    message = str(exit_info.value) + capsys.readouterr().out
    assert "Sup3r-Secret" not in message
    assert FAKE_URL not in message
    assert "aws-0-ca-central-1.pooler.supabase.com" in message  # l'hôte seul est affiché


def test_missing_url_explains_how_to_set_it(monkeypatch, capsys):
    monkeypatch.delenv(publish.ENV_VAR, raising=False)
    with pytest.raises(SystemExit) as exit_info:
        publish.main([])
    assert exit_info.value.code == 1
    assert "export SUPABASE_DB_URL" in capsys.readouterr().out
