"""Tests de pipeline/load.py, sur des mini-fichiers dans un dossier temporaire."""

import csv
from datetime import date

import pytest

from load import LoadError, connect, detect_format, load_month

COLUMNS = [
    "Job Title", "Original Job Title", "NOC21 Code", "External Indicator",
    "First Posting Date", "Vacancy Count", "NAICS", "Province/Territory", "City",
    "Economic  Region", "Employment Type", "Employment Term Telework",
    "Salary Per", "Salary Minimum", "Salary Maximum", "Hours Per",
]


def make_row(**values):
    """Une offre par défaut ; les arguments remplacent des colonnes."""
    row = {column: "NA" for column in COLUMNS}
    row.update({
        "Job Title": "cook", "NOC21 Code": "63200", "External Indicator": "0",
        "First Posting Date": "2024-01-05", "Vacancy Count": "1",
        "Province/Territory": "Québec", "City": "Montréal",
        "Salary Per": "Hour", "Salary Minimum": "20",
    })
    row.update({key.replace("_", " "): value for key, value in values.items()})
    return row


def write_month(raw_dir, month, rows, file_format="tsv_utf16"):
    """Écrit data/raw/AAAA-MM.csv dans l'un des 3 formats du Guichet-Emplois."""
    path = raw_dir / f"{month}.csv"
    if file_format == "tsv_utf16":  # avec l'identifiant et des dates AAAA/MM/JJ
        lines = ["\t".join(["WIC Job Location Snapshot ID"] + COLUMNS)]
        for number, row in enumerate(rows, start=1):
            row = {**row, "First Posting Date": row["First Posting Date"].replace("-", "/")}
            values = [row.pop("id", str(number))] + [row[column] for column in COLUMNS]
            lines.append("\t".join(values))
        path.write_text("\n".join(lines) + "\n", encoding="utf-16")  # FF FE
    else:  # CSV de 2024 : sans identifiant, dates AAAA-MM-JJ
        encoding = "utf-8-sig" if file_format == "csv_utf8" else "cp1252"
        with open(path, "w", newline="", encoding=encoding) as file:
            writer = csv.writer(file)
            writer.writerow(COLUMNS)
            writer.writerows([row[column] for column in COLUMNS] for row in rows)
    return path


@pytest.fixture
def con():
    """Une base DuckDB en mémoire, avec le schéma, les macros et la vue."""
    return connect(":memory:")


def test_detect_format(tmp_path):
    accents = [make_row(Job_Title="Cuisinier’s aide", City="Montréal")]
    assert detect_format(write_month(tmp_path, "2024-05", accents)) == "tsv_utf16"
    assert detect_format(write_month(tmp_path, "2024-06", accents, "csv_utf8")) == "csv_utf8"
    assert detect_format(write_month(tmp_path, "2024-07", accents, "csv_cp1252")) == "csv_cp1252"

    html = tmp_path / "2024-08.csv"
    html.write_text("<html>Erreur</html>", encoding="utf-8")
    with pytest.raises(LoadError, match="format inconnu"):
        detect_format(html)


def test_cp1252_month_keeps_accents(tmp_path, con):
    write_month(tmp_path, "2024-07", [make_row(
        Job_Title="Cuisinier’s aide", City="Montréal", First_Posting_Date="2024-07-03",
    )], "csv_cp1252")

    run = load_month(con, "2024-07", tmp_path)

    assert run["format"] == "csv_cp1252"
    assert con.execute(
        "SELECT job_title, city, posting_id FROM postings"
    ).fetchone() == ("Cuisinier’s aide", "Montréal", None)


def test_reload_is_idempotent(tmp_path, con):
    write_month(tmp_path, "2024-01", [make_row(), make_row(Job_Title="baker")])

    load_month(con, "2024-01", tmp_path)
    load_month(con, "2024-01", tmp_path)

    assert con.execute("SELECT count(*) FROM postings").fetchone()[0] == 2
    assert con.execute("SELECT count(*) FROM load_runs").fetchone()[0] == 2


def test_na_becomes_null_and_types(tmp_path, con):
    write_month(tmp_path, "2024-01", [make_row(NOC21_Code="NA", External_Indicator="1")])
    load_month(con, "2024-01", tmp_path)

    noc, salary_max, is_external, posted = con.execute(
        "SELECT noc21_code, salary_max, is_external, first_posting_date FROM postings"
    ).fetchone()

    assert noc is None and salary_max is None
    assert is_external is True
    assert posted == date(2024, 1, 5)


def test_content_key_ignores_case_and_spaces(con):
    keys = con.execute("""
        SELECT DISTINCT content_key(title, NULL, '63200', 'Montréal', 'Québec', 20, NULL, 'Hour')
        FROM (VALUES ('Cook'), ('cook'), ('Cook  ')) titles(title)
    """).fetchall()
    assert len(keys) == 1


def test_republication_window(tmp_path, con):
    # J0 = 2 janvier 2024. Chaque intitulé est un scénario séparé.
    write_month(tmp_path, "2024-01", [
        make_row(Job_Title=title, First_Posting_Date="2024-01-02")
        for title in ["cook", "baker", "welder", "driver"]
    ] + [make_row(Job_Title="driver", First_Posting_Date="2024-01-02")])  # même jour
    write_month(tmp_path, "2024-02", [
        make_row(Job_Title="cook", First_Posting_Date="2024-02-01"),    # J30
    ])
    write_month(tmp_path, "2024-03", [
        make_row(Job_Title="welder", First_Posting_Date="2024-03-02"),  # J60
        make_row(Job_Title="driver", First_Posting_Date="2024-03-03"),  # J61
    ])
    write_month(tmp_path, "2024-04", [
        make_row(Job_Title="baker", First_Posting_Date="2024-04-01"),   # J90
    ])
    for month in ["2024-01", "2024-02", "2024-03", "2024-04"]:
        load_month(con, month, tmp_path)

    flags = dict(con.execute("""
        SELECT job_title || ' ' || first_posting_date, bool_or(is_republication)
        FROM postings_flagged GROUP BY ALL
    """).fetchall())

    assert flags == {
        "cook 2024-01-02": False, "cook 2024-02-01": True,       # J30 : marquée
        "baker 2024-01-02": False, "baker 2024-04-01": False,    # J90 : non marquée
        "welder 2024-01-02": False, "welder 2024-03-02": True,   # J60 : limite incluse
        "driver 2024-01-02": False, "driver 2024-03-03": False,  # J61, même jour : non
    }
    # La date de l'offre précédente est gardée (pour le rapport par mois)
    assert con.execute(
        "SELECT previous_posting_date FROM postings_flagged "
        "WHERE job_title = 'cook' AND first_posting_date = '2024-02-01'"
    ).fetchone()[0] == date(2024, 1, 2)


@pytest.mark.parametrize("bad_row, check", [
    (make_row(First_Posting_Date="2024-02-05"), "dates_outside_month"),
    (make_row(First_Posting_Date="05.01.2024"), "unparsed_dates"),
    (make_row(Salary_Minimum="1,200"), "bad_salary_min"),
    (make_row(Vacancy_Count="two"), "bad_vacancy_count"),
    (make_row(External_Indicator="NA"), "bad_is_external"),  # vide → NULL
    (make_row(External_Indicator="2"), "bad_is_external"),
    (make_row(id="1"), "duplicate_posting_ids"),
])
def test_failed_check_rolls_back(tmp_path, con, bad_row, check):
    write_month(tmp_path, "2024-01", [make_row()])
    load_month(con, "2024-01", tmp_path)

    write_month(tmp_path, "2024-01", [make_row(), bad_row])  # la 2e ligne est fautive
    with pytest.raises(LoadError, match=check):
        load_month(con, "2024-01", tmp_path)

    # ROLLBACK : l'ancien chargement est intact, et aucun run n'est ajouté
    assert con.execute("SELECT count(*) FROM postings").fetchone()[0] == 1
    assert con.execute("SELECT count(*) FROM load_runs").fetchone()[0] == 1
