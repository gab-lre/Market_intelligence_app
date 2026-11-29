"""Tests de pipeline/download.py, sans aucun appel réseau."""

import csv

import pytest

from download import (
    has_valid_header,
    parse_month,
    record_in_manifest,
    select_monthly_files,
)

SUFFIX = " Job Postings Advertised on Canada's National Job Bank Website"


def make_resource(month_name, language="en", file_format="CSV", url="https://x/f.csv"):
    """Fabrique une ressource qui ressemble à celles de l'API CKAN."""
    return {
        "name_translated": {"en": month_name + SUFFIX},
        "language": [language],
        "format": file_format,
        "url": url,
    }


def test_parse_month():
    assert parse_month("October 2026" + SUFFIX) == "2026-10"
    assert parse_month("January 2023" + SUFFIX) == "2023-01"


def test_parse_month_rejects_bad_name():
    with pytest.raises(ValueError, match="mois introuvable"):
        parse_month("Data dictionary")


def test_select_monthly_files():
    resources = [
        make_resource("September 2026"),
        make_resource("October 2026"),
        make_resource("October 2026", language="fr"),
        make_resource("April 2026", url=""),
        make_resource("March 2026", file_format="PDF"),
    ]

    files, skipped = select_monthly_files(resources)

    # Seuls les CSV anglais avec une URL restent, du plus récent au plus ancien
    assert [file["month"] for file in files] == ["2026-10", "2026-09"]
    assert files[0]["url"] == "https://x/f.csv"
    # Le français est écarté sans bruit ; les deux autres sont signalés
    assert [reason for _, reason in skipped] == ["URL vide", "format PDF"]


def test_has_valid_header(tmp_path):
    utf16 = tmp_path / "utf16.csv"
    utf16.write_text("WIC Job Location Snapshot ID\n", encoding="utf-16")  # FF FE
    utf8 = tmp_path / "utf8.csv"
    utf8.write_text("Job Title,NAICS\n", encoding="utf-8-sig")  # EF BB BF (juin 2024)
    html = tmp_path / "error.csv"
    html.write_text("<html>Erreur</html>", encoding="utf-8")

    assert has_valid_header(utf16)
    assert has_valid_header(utf8)
    assert not has_valid_header(html)


def test_has_valid_header_windows_1252(tmp_path):
    # Juillet et août 2024 : CSV en Windows-1252, sans BOM, avec des accents
    cp1252 = tmp_path / "cp1252.csv"
    cp1252.write_text("Job Title,City\nCuisinier’s aide,Montréal\n", encoding="cp1252")
    assert cp1252.read_bytes()[:9] == b"Job Title"

    assert has_valid_header(cp1252)


def test_record_in_manifest_replaces_month(tmp_path):
    manifest = tmp_path / "manifest.csv"
    record_in_manifest("2024-07", "https://x/a.csv", 10, "aaa", manifest)
    record_in_manifest("2024-08", "https://x/b.csv", 20, "bbb", manifest)
    # Retéléchargement de juillet (--force) : la ligne est remplacée
    record_in_manifest("2024-07", "https://x/a.csv", 11, "ccc", manifest)

    with open(manifest, newline="", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    assert [row["month"] for row in rows] == ["2024-08", "2024-07"]
    assert rows[1]["sha256"] == "ccc"
