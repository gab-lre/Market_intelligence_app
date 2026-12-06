"""Tests de pipeline/report.py et de report_edition.sql, sur une mini-base en mémoire (sans réseau)."""

import json

import pytest

import families
import report
from load import connect
from scores import compute_scores
from test_scores import INSERT_POSTINGS, OCCUPATIONS

# Parts mensuelles écrites à la main (flux « tous ») : stables jusqu'en 2025-10, puis 9 baisses
# sur 10 de 2025-11 à 2026-09 (une hausse en 2026-03), et un creux anormal en 2026-10.
TOTAL = {"2025-11": 0.20, "2025-12": 0.19, "2026-01": 0.18, "2026-02": 0.17,
         "2026-03": 0.175, "2026-04": 0.16, "2026-05": 0.15, "2026-06": 0.14,
         "2026-07": 0.13, "2026-08": 0.12, "2026-09": 0.11, "2026-10": 0.05}
# Début (2025-01 à 2025-03) et fin (2026-07 à 2026-09) des 2 flux : (part, offres)
DIRECT = {"2025-01": (0.12, 30), "2025-02": (0.13, 30), "2025-03": (0.14, 30),
          "2026-07": (0.08, 40), "2026-08": (0.09, 40), "2026-09": (0.10, 40)}
PARTNER = {"2025-01": (0.21, 70), "2025-02": (0.20, 70), "2025-03": (0.22, 70),
           "2026-07": (0.16, 60), "2026-08": (0.16, 60), "2026-09": (0.16, 60)}
MONTHS = [f"{y}-{m:02d}" for y in (2025, 2026) for m in range(1, 13)][:22]  # 2025-01 → 2026-10


def monthly_rows():
    """Les lignes de control_group_monthly : (mois, flux, offres, part automatisable, part témoin)."""
    rows = []
    for month in MONTHS:
        share_d, n_d = DIRECT.get(month, (0.11, 50))
        share_p, n_p = PARTNER.get(month, (0.19, 50))
        rows.append((month, "directes", n_d, share_d, 0.6))
        rows.append((month, "partenaires", n_p, share_p, 0.4))
        rows.append((month, "tous", n_d + n_p, TOTAL.get(month, 0.18), 0.45))
    return rows


@pytest.fixture
def con():
    """Mini-base de l'étape 5 (4 métiers, 24 mois), scores et familles calculés, puis une table
    control_group_monthly écrite à la main pour maîtriser les chiffres de la tendance."""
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
    con.execute("CREATE TABLE oasis_activities AS SELECT noc21_code, a.activity, "
                "CAST(length(noc21_code || a.activity) % 5 AS DOUBLE) AS score "
                "FROM occupations, (SELECT activity FROM (VALUES ('Processing Information'), "
                "('Thinking Creatively')) AS t(activity)) AS a")
    families.compute_families(con)
    con.execute("CREATE OR REPLACE TABLE control_group_monthly (month DATE, flow VARCHAR, "
                "n_postings BIGINT, automatable_share DOUBLE, control_share DOUBLE)")
    con.executemany("INSERT INTO control_group_monthly VALUES (CAST(? || '-01' AS DATE), ?, ?, ?, ?)",
                    monthly_rows())
    return con


@pytest.fixture
def edition(con):
    return report.build_edition(con, "2026-12")


def test_edition_dates(edition):
    assert edition["edition"]["edition_month"] == "2026-12"
    assert edition["edition"]["label"] == "Décembre 2026"
    assert (edition["edition"]["first_month"], edition["edition"]["last_month"]) == ("2024-11", "2026-10")
    assert edition["edition"]["n_postings_unique"] == 20 * 4 * 24 + 20 * 3 + 20 * 3


def test_yearly_uses_main_variant_and_changes(edition):
    yearly = edition["trend"]["yearly"]
    assert [r["year"] for r in yearly] == [2025, 2026]  # 2024 n'a que nov. et déc. (après octobre)
    first, last = yearly[0], yearly[-1]
    # calculée sur les parts non arrondies : à 0,1 point près des parts arrondies du fichier
    assert edition["trend"]["automatable_change_pct"] == pytest.approx(
        100 * (last["automatable_share"] / first["automatable_share"] - 1), abs=0.1)
    assert edition["trend"]["control_change_pct"] == pytest.approx(
        100 * (last["control_share"] / first["control_share"] - 1), abs=0.1)
    assert edition["trend"]["automatable_change_pct"] > 0  # la part de 14111 double dans la mini-base


def test_anomaly_month_never_in_end_months(edition):
    assert edition["trend"]["start_months"] == ["2025-01", "2025-02", "2025-03"]
    assert edition["trend"]["end_months"] == ["2026-07", "2026-08", "2026-09"]
    assert edition["trend"]["anomaly_months"] == ["2026-10"]


def test_anomaly_excluded_even_when_not_last(con, monkeypatch):
    monkeypatch.setattr(report, "ANOMALY_MONTHS", ["2026-08"])
    e = report.build_edition(con, "2026-12")
    assert e["trend"]["end_months"] == ["2026-07", "2026-09", "2026-10"]


def test_declining_months_counts_monthly_drops_since_trend_start(edition):
    trend = edition["trend"]
    assert trend["since_month"] == "2025-11"
    assert (trend["compared_months"], trend["declining_months"]) == (10, 9)


def test_flows_start_and_end_are_3_month_means(edition):
    flows = {f["flow"]: f for f in edition["trend"]["flows"]}
    assert set(flows) == {"directes", "partenaires", "tous"}
    assert (flows["directes"]["start_share"], flows["directes"]["end_share"]) == (0.13, 0.09)
    assert (flows["partenaires"]["start_share"], flows["partenaires"]["end_share"]) == (0.21, 0.16)


def test_partner_postings_share(edition):
    assert (edition["trend"]["partner_postings_start"], edition["trend"]["partner_postings_end"]) == (0.7, 0.6)


def test_monthly_keeps_every_month_and_flow(edition):
    assert len(edition["trend"]["monthly"]) == 3 * len(MONTHS)
    assert edition["trend"]["monthly"][0] == {"month": "2025-01", "flow": "directes",
                                              "automatable_share": 0.12, "n_postings": 30}


def test_showcase_counts_and_order(edition):
    s = edition["showcase"]
    assert s["n_occupations"] == 2  # 14111 et 21232 : centile ≥ 75, travail d'information
    # 14111 monte (ratio de 2) ; 21232 est stable (ratio de 1) : ni en hausse ni en baisse
    assert (s["n_ranked"], s["n_rising"], s["n_falling"]) == (2, 1, 0)
    first = s["occupations"][0]
    assert {k: first[k] for k in ("noc21_code", "name", "n_postings_12m", "change_pct")} == {
        "noc21_code": "14111", "name": "Name 14111", "n_postings_12m": 300, "change_pct": 100.0}
    changes = [o["change_pct"] for o in s["occupations"] if o["change_pct"] is not None]
    assert changes == sorted(changes, reverse=True)


def test_showcase_occupation_has_its_scores_and_family(con, edition):
    # V2 : la fiche opportunité du rapport a besoin du score général, des 4 sous-scores et de la famille
    scores = con.execute("""SELECT overall_score, demand_score, dynamic_score, tension_score,
        automation_score, wage_change FROM occupation_scores
        WHERE version = 'unique' AND noc21_code = '14111'""").fetchone()
    o = next(o for o in edition["showcase"]["occupations"] if o["noc21_code"] == "14111")
    assert o["family_code"] == "autres"  # seul de sa catégorie dans la mini-base
    assert [o[k] for k in ("overall_score", "demand_score", "dynamic_score", "tension_score",
                           "automation_score", "wage_change_pct")] == [round(v, 1) for v in scores]


@pytest.fixture
def con_sectors(con):
    """Les 300 offres de 14111 sur 12 mois : 100 directes en finance (nov. à mars), 80 directes
    en santé (avril à juillet), 120 des sites partenaires (août à octobre), sans secteur.
    21232 : 240 offres directes, toutes sans secteur."""
    con.execute("""UPDATE postings SET
        naics = CASE WHEN month BETWEEN '2025-11' AND '2026-03' THEN 'Finance and insurance'
                     WHEN month BETWEEN '2026-04' AND '2026-07' THEN 'Health care' END,
        is_external = month >= '2026-08'
        WHERE noc21_code = '14111'""")
    return con


def test_sectors_are_shares_of_direct_postings(con_sectors):
    occupations = report.build_edition(con_sectors, "2026-12")["showcase"]["occupations"]
    o = next(o for o in occupations if o["noc21_code"] == "14111")
    assert o["n_direct_postings"] == 180
    assert o["top_sectors"] == [{"sector": "Finance and insurance", "share": round(100 / 180, 4)},
                                {"sector": "Health care", "share": round(80 / 180, 4)}]
    other = next(o for o in occupations if o["noc21_code"] == "21232")
    assert (other["n_direct_postings"], other["top_sectors"]) == (240, [])


def test_dose_has_both_samples_in_unique_version(edition):
    assert {d["sample"] for d in edition["dose"]} == {"all", "without_category_1"}
    assert all(set(d) == {"sample", "n_occupations", "change_per_10_points", "t_stat"}
               for d in edition["dose"])


# --- Repères par famille (tâche 2) -------------------------------------------------------
# Dans la mini-base, 14111 et 21232 sont seuls de leur catégorie : une famille « Autres ».
# Offres des 12 derniers mois (2025-11 à 2026-10) : 300 pour 14111, 240 pour 21232.

@pytest.fixture
def con_places(con):
    """La mini-base avec des provinces et des intitulés pour les 12 derniers mois."""
    con.execute("""UPDATE postings SET province = CASE
        WHEN noc21_code = '14111' THEN 'Ontario'
        WHEN noc21_code = '21232' AND month < '2026-04' THEN 'Quebec'
        ELSE 'Alberta' END""")
    # 100 « Census Enumerator » et 80 « census enumerator » : un seul intitulé de 180 offres
    con.execute("UPDATE postings SET job_title = 'Census Enumerator' "
                "WHERE noc21_code = '14111' AND month BETWEEN '2025-11' AND '2026-03'")
    con.execute("UPDATE postings SET job_title = 'census enumerator' "
                "WHERE noc21_code = '14111' AND month BETWEEN '2026-04' AND '2026-07'")
    return con


def only_family(con):
    families_ = report.build_edition(con, "2026-12")["families"]
    assert len(families_) == 1
    return families_[0]


def test_family_figures_come_from_task_families(con_places):
    f = only_family(con_places)
    ratio, label = con_places.execute(
        "SELECT dynamic_ratio, family_label FROM task_families").fetchone()
    assert (f["family_code"], f["label"], f["n_occupations"]) == ("autres", label, 2)
    assert f["n_postings_12m"] == 540
    assert f["change_pct"] == round(100 * (ratio - 1), 1)
    assert (f["n_rising"], f["n_falling"]) == (1, 0)


def test_top_provinces_are_3_largest_shares(con_places):
    # Ontario 300, Alberta 140 (21232 d'avril à octobre 2026), Quebec 100
    assert only_family(con_places)["top_provinces"] == [
        {"province": "Ontario", "share": round(300 / 540, 4)},
        {"province": "Alberta", "share": round(140 / 540, 4)},
        {"province": "Quebec", "share": round(100 / 540, 4)},
    ]


def test_titles_are_grouped_case_insensitively(con_places):
    # job 21232 : 240 ; census enumerator : 100 + 80 = 180 ; job 14111 : 120.
    # L'intitulé s'affiche sous son orthographe la plus fréquente (100 « Census Enumerator »).
    assert only_family(con_places)["top_titles"] == ["job 21232", "Census Enumerator", "job 14111"]


def test_wage_median_of_family(con_places):
    # 300 × 21 $/h (14111), 180 × 20 $/h et 60 × 33 $/h (21232) : la médiane est 21 $/h
    f = only_family(con_places)
    assert (f["wage_median"], f["n_wages"]) == (21.0, 540)


def test_wage_median_is_null_under_30_wages(con_places):
    con_places.execute("""UPDATE postings SET salary_per = NULL
        WHERE first_posting_date >= DATE '2025-11-01' AND posting_id NOT IN (
            SELECT posting_id FROM postings
            WHERE first_posting_date >= DATE '2025-11-01' AND noc21_code IN ('14111', '21232')
            ORDER BY posting_id LIMIT 29)""")
    f = only_family(con_places)
    assert (f["wage_median"], f["n_wages"]) == (None, 29)


def test_showcase_shares_sum_to_one(con_places):
    assert only_family(con_places)["showcase_share"] == 1.0


# --- Écriture du fichier (tâche 3) ---------------------------------------------------------

def test_write_is_idempotent(con, tmp_path):
    report.write_edition(report.build_edition(con, "2026-12"), tmp_path / "a.json")
    report.write_edition(report.build_edition(con, "2026-12"), tmp_path / "b.json")
    assert (tmp_path / "a.json").read_bytes() == (tmp_path / "b.json").read_bytes()


def test_written_file_is_sorted_utf8_json(edition, tmp_path):
    path = tmp_path / "edition.json"
    report.write_edition(edition, path)
    text = path.read_text(encoding="utf-8")
    assert json.loads(text) == edition
    assert "Décembre 2026" in text  # lisible, pas « D\\u00e9cembre »
    assert text.endswith("}\n")
    assert list(json.loads(text)) == sorted(edition)  # clés triées


@pytest.mark.parametrize("value", ["décembre", "2026-13", "2026-1"])
def test_edition_argument_is_checked(value):
    with pytest.raises(SystemExit):
        report.main(["--edition", value])


def test_edition_argument_is_required():
    with pytest.raises(SystemExit):
        report.main([])
