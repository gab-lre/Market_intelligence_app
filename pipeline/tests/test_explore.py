"""Tests de pipeline/explore.py."""

import sys
from pathlib import Path

# Rend le dossier pipeline/ importable depuis les tests
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from explore import load_file  # noqa: E402


def test_load_file_reads_utf16_tsv(tmp_path):
    # Un mini-fichier au même format que le Guichet-Emplois :
    # tabulations, UTF-16, et une valeur manquante écrite « NA »
    lines = [
        "WIC Job Location Snapshot ID\tJob Title\tNAICS",
        "1\tbartender\t722",
        "2\tcook\tNA",
        "3\tcashier\t445",
    ]
    path = tmp_path / "mini.csv"
    path.write_text("\n".join(lines) + "\n", encoding="utf-16")

    table = load_file(path)

    assert table.count("*").fetchone()[0] == 3
    assert table.columns == ["WIC Job Location Snapshot ID", "Job Title", "NAICS"]
    # « NA » reste du texte : on ne le transforme pas à la lecture
    assert table.filter("NAICS = 'NA'").count("*").fetchone()[0] == 1
