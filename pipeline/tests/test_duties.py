"""Tests de pipeline/duties.py, sur un petit fichier écrit à la main (sans réseau)."""

import json

import pytest

import duties
from load import connect

# Comme le vrai fichier : BOM, 2 lignes d'en-tête, point-virgule, fins de ligne CRLF.
# 14101 a 2 sous-profils, listés dans le désordre, avec une tâche répétée de l'un à l'autre.
CSV = ("Column1;Column2\r\n"
       "Code de profil professionnel SIPeC.00;Fonctions principales\r\n"
       "14101.01;répondre au téléphone\r\n"
       "14101.00;accueillir les visiteurs\r\n"
       '14101.00;"fixer des rendez-vous; les confirmer"\r\n'
       "14101.01;Accueillir les  visiteurs.\r\n"
       "14111.00;saisir des données\r\n"
       "21232.00;écrire du code\r\n")


@pytest.fixture
def rows(tmp_path):
    path = tmp_path / "duties.csv"
    path.write_text(CSV, encoding="utf-8-sig")
    return duties.read_duties(path)


def test_read_duties_skips_both_headers_and_keeps_quoted_semicolons(rows):
    assert len(rows) == 6
    assert rows[0] == ("14101.01", "répondre au téléphone")
    assert ("14101.00", "fixer des rendez-vous; les confirmer") in rows


def test_sub_profiles_are_merged_in_profile_order_without_duplicates(rows):
    # 14101.00 d'abord, puis 14101.01 ; « Accueillir les  visiteurs. » est la même tâche
    # (majuscule, espaces et point final ne comptent pas) : gardée une fois, sous sa 1re forme
    assert duties.group_by_code(rows)["14101"] == [
        "accueillir les visiteurs", "fixer des rendez-vous; les confirmer", "répondre au téléphone"]


def test_build_keeps_only_showcase_codes(rows):
    data = duties.build_duties(rows, ["14111", "14101"])
    assert data["source"] == duties.SOURCE
    assert set(data["duties"]) == {"14101", "14111"}
    assert data["duties"]["14111"] == ["saisir des données"]


def test_build_stops_when_a_showcase_code_has_no_duties(rows):
    with pytest.raises(ValueError, match="99999"):
        duties.build_duties(rows, ["14111", "99999"])


def test_showcase_codes_come_from_the_unique_version():
    con = connect(":memory:")
    con.execute("CREATE TABLE occupation_scores (noc21_code VARCHAR, version VARCHAR, is_showcase BOOLEAN)")
    con.executemany("INSERT INTO occupation_scores VALUES (?, ?, ?)", [
        ("21232", "unique", True), ("14111", "unique", True), ("64100", "unique", False),
        ("73300", "all", True)])  # vitrine seulement dans la version de contrôle : écarté
    assert duties.showcase_codes(con) == ["14111", "21232"]


def test_write_is_idempotent_sorted_utf8(rows, tmp_path):
    data = duties.build_duties(rows, ["21232", "14101"])
    duties.write_duties(data, tmp_path / "a.json")
    duties.write_duties(duties.build_duties(rows, ["14101", "21232"]), tmp_path / "b.json")
    text = (tmp_path / "a.json").read_text(encoding="utf-8")
    assert (tmp_path / "a.json").read_bytes() == (tmp_path / "b.json").read_bytes()
    assert "écrire du code" in text and text.endswith("\n")
    assert list(json.loads(text)["duties"]) == ["14101", "21232"]
