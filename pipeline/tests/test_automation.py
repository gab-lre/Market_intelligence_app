"""Tests de pipeline/automation.py, sur une mini-base en mémoire."""

import pytest

from automation import OASIS_COLUMNS, build_noc_names, compute_index, load_oasis
from load import connect

LOW, HIGH = 1.0, 5.0
# Profils inventés : notes 3 par défaut, sauf celles indiquées
PROFILES = {
    # bureau routinier et sédentaire : 2 sous-profils, notes moyennées
    "14111.00": {"processing_information": HIGH, "documenting_information": HIGH,
                 "tasks_repetition": HIGH, "freedom_decisions": LOW,
                 "structured_work": LOW, "physical_activities": LOW,
                 "handling_objects": LOW},
    "14111.01": {"processing_information": HIGH, "documenting_information": HIGH,
                 "tasks_repetition": HIGH, "freedom_decisions": LOW,
                 "structured_work": LOW, "physical_activities": LOW,
                 "handling_objects": LOW, "thinking_creatively": LOW},
    "51120.00": {"thinking_creatively": HIGH, "freedom_decisions": HIGH,  # créatif
                 "making_decisions": HIGH, "tasks_repetition": LOW,
                 "assisting_caring": HIGH, "interpersonal_relationships": HIGH},
    "72300.00": {"physical_activities": HIGH, "handling_objects": HIGH,  # manuel
                 "processing_information": LOW},
    # 2 sous-profils (notes 1 et 5) contre un profil unique à 3 partout
    "13101.00": {note: LOW for note in ["processing_information", "making_decisions"]},
    "13101.01": {note: HIGH for note in ["processing_information", "making_decisions"]},
    "13102.00": {},
    # caissier : routinier mais peu d'information, hors catégorie 1
    "65100.00": {"processing_information": LOW, "documenting_information": LOW,
                 "tasks_repetition": HIGH, "freedom_decisions": LOW},
}


def write_oasis(directory):
    """Écrit les 2 fichiers OaSIS au format réel : « ; », BOM UTF-8, CRLF."""
    for name, (code_column, notes) in OASIS_COLUMNS.items():
        header = [code_column, "OaSIS Label - Final", "Other, with comma", *notes.values()]
        lines = [";".join(header)]
        for code, values in PROFILES.items():
            ratings = [str(values.get(note, 3.0)) for note in notes]
            lines.append(";".join([code, f"Label {code}", "x", *ratings]))
        (directory / name).write_text("\r\n".join(lines) + "\r\n", encoding="utf-8-sig")


@pytest.fixture
def con(tmp_path):
    """Mini-base : OaSIS, noms des métiers (mois TSV inventé) et indice calculé."""
    write_oasis(tmp_path)
    month = tmp_path / "2026-10.csv"
    month.write_text("NOC21 Code\tNOC21 Code Name\n14111\tData entry clerks\n"
                     "72300\tPlumbers\nNA\tNA\n", encoding="utf-16")
    con = connect(":memory:")
    load_oasis(con, tmp_path)
    build_noc_names(con, month)
    compute_index(con)
    return con


def index_of(con, code):
    return con.execute(
        "SELECT automation_index FROM occupations WHERE noc21_code = ?", [code]
    ).fetchone()[0]


def test_subprofiles_are_averaged(con):
    rows = con.execute(
        "SELECT noc21_code, n_profiles FROM occupations ORDER BY noc21_code"
    ).fetchall()
    assert ("14111", 2) in rows  # « 14111.00 » et « 14111.01 » -> 14111
    assert len(rows) == 6        # 8 profils, 6 codes
    # moyenne de 1 et 5 = 3 : même indice que le profil unique à 3 partout
    assert index_of(con, "13101") == pytest.approx(index_of(con, "13102"))


def test_zscores_have_zero_mean(con):
    columns = [c for c in con.table("occupation_zscores").columns if c.startswith("z_")]
    means = con.execute(
        f"SELECT {', '.join(f'avg({c})' for c in columns)} FROM occupation_zscores"
    ).fetchone()
    assert len(columns) == 11
    assert means == pytest.approx([0] * 11, abs=1e-9)


def test_routine_office_beats_creative_and_manual(con):
    assert index_of(con, "14111") > index_of(con, "51120")
    assert index_of(con, "14111") > index_of(con, "72300")
    assert con.execute(
        "SELECT automation_percentile FROM occupations WHERE noc21_code = '14111'"
    ).fetchone()[0] == 100.0


def test_teer_and_names(con):
    names = {code: (name, source, teer, category) for code, name, source, teer, category
             in con.execute("SELECT * FROM noc_names").fetchall()}
    assert names["14111"] == ("Data entry clerks", "job_bank", 4, 1)  # FEER = 2e chiffre
    assert names["72300"] == ("Plumbers", "job_bank", 2, 7)
    assert names["51120"] == ("Label 51120.00", "oasis", 1, 5)     # absent du mois
    assert len(names) == 6


def test_information_work(con):
    flags = dict(con.execute(
        "SELECT noc21_code, is_information_work FROM occupations").fetchall())
    assert flags["14111"]        # beaucoup d'information
    assert flags["13102"]        # catégorie 1, même avec une information moyenne
    assert not flags["65100"]    # routinier, peu d'information, catégorie 6
    assert not flags["72300"]
