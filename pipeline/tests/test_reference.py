"""Tests de pipeline/reference.py, sans aucun appel réseau."""

import pytest

from reference import has_duties_rows, has_oasis_header, select_reference_files


def make_resource(name, language="en", url="https://x/f.csv"):
    return {"name_translated": {"en": name}, "language": [language],
            "format": "CSV", "url": url}


def test_select_reference_files():
    resources = [
        make_resource("Work Activities 2025 v1.0"),
        make_resource("Work Context 2025 v1.0", url="https://x/c.csv"),
        make_resource("Work Context 2025 v1.0", language="fr", url="https://x/fr.csv"),
        make_resource("Skills 2025 v1.0"),
        make_resource("Main Duties 2025 v1.0", url="https://x/duties-en.csv"),
        make_resource("Main Duties 2025 v1.0", language="fr", url="https://x/duties-fr.csv"),
    ]
    # les 2 fichiers de l'indice en anglais, les tâches en français (le texte affiché par l'app)
    assert select_reference_files(resources) == {
        ("Work Activities 2025 v1.0", "en"): "https://x/f.csv",
        ("Work Context 2025 v1.0", "en"): "https://x/c.csv",
        ("Main Duties 2025 v1.0", "fr"): "https://x/duties-fr.csv",
    }


def test_select_reference_files_missing():
    with pytest.raises(ValueError, match="Work Context"):
        select_reference_files([make_resource("Work Activities 2025 v1.0")])


def test_select_reference_files_needs_french_duties():
    resources = [make_resource("Work Activities 2025 v1.0"), make_resource("Work Context 2025 v1.0"),
                 make_resource("Main Duties 2025 v1.0")]  # seulement l'anglais
    with pytest.raises(ValueError, match="Main Duties"):
        select_reference_files(resources)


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


def test_has_duties_rows(tmp_path):
    # Le fichier français a 2 lignes d'en-tête (« Column1;Column2 », puis les titres), sans « OaSIS »
    good = tmp_path / "good.csv"
    good.write_text("Column1;Column2\r\nCode de profil;Fonctions\r\n14111.00;saisir des données\r\n",
                    encoding="utf-8-sig")
    no_bom = tmp_path / "no_bom.csv"
    no_bom.write_text("Column1;Column2\r\n14111.00;saisir des données\r\n", encoding="utf-8")
    html = tmp_path / "error.csv"
    html.write_text("<html>Erreur</html>", encoding="utf-8-sig")

    assert has_duties_rows(good)
    assert not has_duties_rows(no_bom)
    assert not has_duties_rows(html)
