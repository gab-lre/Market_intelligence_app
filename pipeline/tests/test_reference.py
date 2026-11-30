"""Tests de pipeline/reference.py, sans aucun appel réseau."""

import pytest

from reference import has_oasis_header, select_reference_files


def make_resource(name, language="en", url="https://x/f.csv"):
    return {"name_translated": {"en": name}, "language": [language],
            "format": "CSV", "url": url}


def test_select_reference_files():
    resources = [
        make_resource("Work Activities 2025 v1.0"),
        make_resource("Work Context 2025 v1.0", url="https://x/c.csv"),
        make_resource("Work Context 2025 v1.0", language="fr", url="https://x/fr.csv"),
        make_resource("Skills 2025 v1.0"),
    ]
    assert select_reference_files(resources) == {
        "Work Activities 2025 v1.0": "https://x/f.csv",
        "Work Context 2025 v1.0": "https://x/c.csv",
    }


def test_select_reference_files_missing():
    with pytest.raises(ValueError, match="Work Context"):
        select_reference_files([make_resource("Work Activities 2025 v1.0")])


def test_has_oasis_header(tmp_path):
    good = tmp_path / "good.csv"
    good.write_text("OaSIS Code - Final;Evaluating \r\n", encoding="utf-8-sig")
    no_bom = tmp_path / "no_bom.csv"
    no_bom.write_text("OaSIS Code - Final;Evaluating \r\n", encoding="utf-8")
    html = tmp_path / "error.csv"
    html.write_text("<html>Erreur</html>", encoding="utf-8-sig")

    assert has_oasis_header(good)
    assert not has_oasis_header(no_bom)
    assert not has_oasis_header(html)
