"""Tests de pipeline/families.py et de families.sql, sur une mini-base en mémoire (sans réseau)."""

import pytest

import families
from load import connect

# Vitrine inventée : 3 métiers de la catégorie 14 (une famille), 2 isolés (« Autres »),
# et 1 métier hors vitrine. (code, vitrine, offres 12 mois, part, ratio, offres 3 mois, 3 mois un an plus tôt)
SCORES = [
    ("14100", True, 300, 0.03, 0.5, 20, 40),
    ("14101", True, 300, 0.03, 0.5, 20, 40),
    ("14102", True, 300, 0.03, None, 20, 40),  # sans Dynamique
    ("21232", True, 400, 0.04, 1.5, 60, 40),
    ("64100", True, 200, 0.02, 0.8, 10, 10),
    ("73300", False, 900, 0.09, 1.0, 90, 90),  # hors vitrine : jamais dans une famille
]
ACTIVITIES = ["Documenting and Recording Information", "Processing Information",
              "Thinking Creatively", "Selling or Influencing Others"]


@pytest.fixture
def con():
    con = connect(":memory:")
    con.execute("CREATE TABLE occupation_scores (noc21_code VARCHAR, version VARCHAR, "
                "is_showcase BOOLEAN, n_postings_12m BIGINT, demand_share DOUBLE, "
                "dynamic_ratio DOUBLE, n_postings_3m BIGINT, n_postings_prev_3m BIGINT)")
    con.executemany("INSERT INTO occupation_scores VALUES (?, 'unique', ?, ?, ?, ?, ?, ?)", SCORES)
    # 2 fenêtres de 3 mois, et 100 offres du Canada dans chacune
    con.execute("CREATE TABLE score_periods AS SELECT * FROM (VALUES "
                "('recent_3m', DATE '2026-08-01', DATE '2026-11-01'), "
                "('prev_3m', DATE '2025-08-01', DATE '2025-11-01')) AS t(period, start_date, end_date)")
    con.execute("DROP VIEW unique_postings")  # connect() la crée sur postings ; ici, une simple table
    con.execute("CREATE TABLE unique_postings AS "
                "SELECT DATE '2026-09-01' AS first_posting_date FROM range(100) "
                "UNION ALL SELECT DATE '2025-09-01' FROM range(100)")
    # Notes OaSIS : la catégorie 14 consigne beaucoup ; 21232 est créatif ; les autres, moyens
    con.execute("CREATE TABLE oasis_activities (noc21_code VARCHAR, activity VARCHAR, score DOUBLE)")
    for code, *_ in SCORES:
        for activity in ACTIVITIES:
            score = 3.0
            if code.startswith("14") and activity.startswith("Documenting"):
                score = 5.0
            if code.startswith("14") and activity.startswith("Processing"):
                score = 4.5
            if code == "21232" and activity.startswith("Thinking"):
                score = 5.0
            con.execute("INSERT INTO oasis_activities VALUES (?, ?, ?)", [code, activity, score])
    families.compute_families(con)
    return con


def family_of(con, code):
    row = con.execute("SELECT family_code FROM occupation_families WHERE noc21_code = ?", [code]).fetchone()
    return row[0] if row else None


def test_family_is_the_noc_group_or_autres_under_3_occupations(con):
    assert [family_of(con, c) for c in ("14100", "14101", "14102")] == ["14", "14", "14"]
    assert family_of(con, "21232") == "autres"  # seul de sa catégorie
    assert family_of(con, "64100") == "autres"
    assert family_of(con, "73300") is None      # hors vitrine


def test_family_figures(con):
    n, posts, share, up, down, none, ratio = con.execute(
        "SELECT n_occupations, n_postings_12m, demand_share, n_rising, n_falling, "
        "n_without_dynamic, dynamic_ratio FROM task_families WHERE family_code = '14'").fetchone()
    assert (n, posts, up, down, none) == (3, 900, 0, 2, 1)
    assert share == pytest.approx(0.09)
    assert ratio == pytest.approx((60 / 100) / (120 / 100))  # 0,5 : la part est divisée par 2


def test_family_activities_are_the_highest_z_and_autres_has_none(con):
    acts = con.execute("SELECT activity_1, activity_2 FROM task_families "
                       "WHERE family_code = '14'").fetchone()
    assert acts == ("la consignation d'information", "le traitement de l'information")
    assert con.execute("SELECT activity_1 FROM task_families "
                       "WHERE family_code = 'autres'").fetchone()[0] is None


def test_a_family_without_label_stops_the_script(con):
    # 3 métiers de la catégorie 99 dans la vitrine : une nouvelle famille, sans libellé
    for code in ("99100", "99101", "99102"):
        con.execute("INSERT INTO occupation_scores VALUES (?, 'unique', true, 300, 0.03, 1, 30, 30)", [code])
    with pytest.raises(ValueError, match="sans libellé"):
        families.compute_families(con)


def test_load_activities_reads_the_wide_file_and_averages_sub_profiles(tmp_path):
    (tmp_path / families.ACTIVITIES_FILE).write_text(
        "Code OaSIS;OaSIS Label - Final;Processing Information;Thinking Creatively\n"
        "14111.00;Clerk A;4;2\n"
        "14111.01;Clerk B;2;2\n"
        "21232.00;Developer;3;5\n", encoding="utf-8")
    con = connect(":memory:")
    codes, activities = families.load_activities(con, tmp_path)
    assert (codes, activities) == (2, 2)
    score = con.execute("SELECT score FROM oasis_activities WHERE noc21_code = '14111' "
                        "AND activity = 'Processing Information'").fetchone()[0]
    assert score == 3.0  # moyenne des 2 sous-profils
