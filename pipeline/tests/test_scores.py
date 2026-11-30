"""Tests de pipeline/scores.py et des fichiers SQL de l'étape 5, sur une mini-base en mémoire."""

from datetime import date

import pytest

from load import SQL_DIR, connect
from scores import compute_scores

# 4 métiers inventés : (code, FEER, centile, indice, travail d'information)
OCCUPATIONS = [
    ("14111", 4, 100.0, 3.0, True),   # automatisable : sa part double
    ("21232", 1, 88.0, 2.0, True),    # automatisable : salaires à l'heure et à l'année
    ("64100", 4, 40.0, -1.0, False),  # témoin
    ("73300", 3, 20.0, -2.0, False),  # témoin, sans aucun salaire : Tension NULL
]

# 24 mois d'offres, de 2024-11 à 2026-10 (le dernier mois donne les fenêtres).
# 20 offres par code et par mois, sauf 14111 (40 de 2026-08 à 2026-10) et 64100
# (40 de 2025-08 à 2025-10) : 100 offres par mois sur ces 2 périodes, donc la part
# de 14111 passe de 20 % à 40 %, soit un dynamic_ratio de 2.
# Salaires : 73300 n'en a pas ; 21232 a, avant 2025-11, une moitié à 30 $/h et une
# moitié à 39 000 $/an (20 $/h), puis 1/4 à 33 $/h (+10 %) et 3/4 à 39 000 $/an (0 %) ;
# les autres ont 20 $/h, puis 21 $/h.
INSERT_POSTINGS = """
INSERT INTO postings (month, posting_id, job_title, noc21_code, first_posting_date,
                      is_external, city, salary_per, salary_min, salary_max,
                      content_key, source_format)
WITH months AS (
    SELECT CAST(d AS DATE) AS d
    FROM range(TIMESTAMP '2024-11-01', TIMESTAMP '2026-11-01', INTERVAL 1 MONTH) AS t(d)
),
counts AS (
    SELECT d, code,
           CASE WHEN code = '14111' AND d >= DATE '2026-08-01' THEN 40
                WHEN code = '64100' AND d BETWEEN DATE '2025-08-01' AND DATE '2025-10-01' THEN 40
                ELSE 20 END AS n
    FROM months, (VALUES ('14111'), ('21232'), ('64100'), ('73300')) AS c(code)
),
offers AS (
    SELECT d, code, i, d >= DATE '2025-11-01' AS recent,
           CASE WHEN code = '73300' THEN NULL
                WHEN code = '21232' AND d < DATE '2025-11-01' THEN
                     CASE WHEN i % 2 = 0 THEN 'Hour' ELSE 'Year' END
                WHEN code = '21232' THEN CASE WHEN i % 4 = 0 THEN 'Hour' ELSE 'Year' END
                ELSE 'Hour' END AS unit
    FROM counts, range(n) AS r(i)
)
SELECT strftime(d, '%Y-%m'), code || '-' || d || '-' || i, 'job ' || code, code,
       d + CAST(i % 28 AS INTEGER), false, 'City', unit,
       CASE WHEN unit = 'Year' THEN 39000
            WHEN unit = 'Hour' AND code = '21232' THEN CASE WHEN recent THEN 33 ELSE 30 END
            WHEN unit = 'Hour' THEN CASE WHEN recent THEN 21 ELSE 20 END END,
       NULL, md5(code || d || i), 'tsv_utf16'  -- une clé par offre : aucune republication
FROM offers
"""


@pytest.fixture
def con():
    """Mini-base : 4 métiers, 24 mois d'offres, scores calculés."""
    con = connect(":memory:")
    con.execute("CREATE TABLE occupations (noc21_code VARCHAR, teer INTEGER, "
                "automation_percentile DOUBLE, automation_index DOUBLE, "
                "is_information_work BOOLEAN)")
    con.executemany("INSERT INTO occupations VALUES (?, ?, ?, ?, ?)", OCCUPATIONS)
    con.execute("CREATE TABLE noc_names AS SELECT noc21_code, 'Name ' || noc21_code "
                "AS noc21_name, CAST(left(noc21_code, 1) AS INTEGER) AS broad_category "
                "FROM occupations")
    con.execute(INSERT_POSTINGS)
    compute_scores(con)
    return con


def metric(con, column, code, version="unique"):
    return con.execute(
        f"SELECT {column} FROM occupation_scores WHERE noc21_code = ? AND version = ?",
        [code, version],
    ).fetchone()[0]


def test_hourly_wage():
    con = connect(":memory:")
    year, hour, too_low, no_unit, range_middle = con.execute(
        "SELECT hourly_wage(52000, NULL, 'Year'), hourly_wage(20, 20, 'Hour'), "
        "hourly_wage(10, 10, 'Hour'), hourly_wage(20, 20, NULL), "
        "hourly_wage(20, 30, 'Hour')"
    ).fetchone()
    assert year == pytest.approx(26.67, abs=0.01)  # 52 000 ÷ 1 950 h
    assert hour == 20
    assert too_low is None   # sous 15 $/h : écarté
    assert no_unit is None   # unité absente : on ne devine pas
    assert range_middle == 25  # milieu de la fourchette


def test_unique_postings_removes_republications_and_exact_duplicates():
    con = connect(":memory:")
    dates = [date(2026, 1, 1), date(2026, 1, 1),  # doublon exact (même jour)
             date(2026, 1, 11),                   # republication (10 jours après)
             date(2026, 4, 11)]                   # 90 jours après : une nouvelle offre
    for number, posted in enumerate(dates):
        con.execute("INSERT INTO postings (month, posting_id, first_posting_date, "
                    "content_key, source_format) VALUES (?, ?, ?, 'same', 'tsv_utf16')",
                    [posted.strftime("%Y-%m"), str(number), posted])
    kept = con.execute("SELECT first_posting_date FROM unique_postings "
                       "ORDER BY first_posting_date").fetchall()
    assert kept == [(date(2026, 1, 1),), (date(2026, 4, 11),)]


def test_shares_sum_to_one(con):
    sums = con.execute("SELECT version, sum(demand_share) FROM occupation_scores "
                       "GROUP BY version").fetchall()
    assert len(sums) == 2  # les 2 versions
    for _, total in sums:
        assert total == pytest.approx(1.0)


def test_dynamic_ratio_doubles(con):
    assert metric(con, "dynamic_ratio", "14111") == pytest.approx(2.0)
    assert metric(con, "dynamic_ratio", "14111", "all") == pytest.approx(2.0)
    assert metric(con, "dynamic_score", "14111") == 100  # la plus forte hausse


def test_tension_is_computed_by_salary_unit(con):
    # À l'heure : +10 % ; à l'année : 0 % ; 120 salaires de chaque avant, donc 5 %.
    assert metric(con, "wage_change", "21232") == pytest.approx(5.0)
    assert metric(con, "n_wage_units", "21232") == 2
    # La médiane globale, elle, passe de 25 à 20 $/h (−20 %) parce que les offres
    # à l'année deviennent majoritaires : c'est l'effet de composition évité.
    before, after = (metric(con, "wage_median_prev_12m", "21232"),
                     metric(con, "wage_median_12m", "21232"))
    assert (before, after) == (pytest.approx(25.0), pytest.approx(20.0))


def test_overall_score_follows_weights(con):
    con.execute("UPDATE score_weights SET demand = 10, dynamic = 20, tension = 30, "
                "automation = 40 WHERE is_main")
    con.execute((SQL_DIR / "scores.sql").read_text(encoding="utf-8"))
    rows = con.execute(
        "SELECT overall_score, demand_score, dynamic_score, tension_score, automation_score "
        "FROM occupation_scores WHERE overall_score IS NOT NULL"
    ).fetchall()
    assert len(rows) == 6  # 3 métiers classés × 2 versions
    for overall, demand, dynamic, tension, automation in rows:
        expected = (10 * demand + 20 * dynamic + 30 * tension + 40 * automation) / 100
        assert overall == pytest.approx(expected)


def test_missing_tension_gives_null_overall(con):
    assert metric(con, "tension_score", "73300") is None
    assert metric(con, "overall_score", "73300") is None  # jamais calculé sur 3 scores
    assert metric(con, "n_scores", "73300") == 3
    assert metric(con, "unranked_reason", "73300").startswith("Tension absente")
