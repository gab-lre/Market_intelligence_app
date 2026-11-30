"""Téléchargement des référentiels OaSIS 2025 v1.0 (EDSC), en anglais.

Usage :
    python pipeline/reference.py           # les fichiers manquants
    python pipeline/reference.py --force   # retélécharge

Licence : Licence du gouvernement ouvert – Canada.
"""

import argparse
from pathlib import Path

from download import UTF8_BOM, download_file, fetch_resources

OASIS_PACKAGE_ID = "10ce43bd-fb58-4969-806b-4bffebc87bec"
REFERENCE_DIR = Path(__file__).resolve().parent.parent / "data" / "reference"
# Nom de la ressource dans l'API -> nom du fichier dans data/reference/
OASIS_FILES = {
    "Work Activities 2025 v1.0": "oasis_work_activities.csv",
    "Work Context 2025 v1.0": "oasis_work_context.csv",
}


def select_reference_files(resources):
    """Renvoie {nom de ressource: url} pour les 2 fichiers OaSIS anglais.

    Lève ValueError si l'un d'eux manque : on ne devine jamais une URL.
    """
    found = {}
    for resource in resources:
        name = resource.get("name_translated", {}).get("en", "")
        if (name in OASIS_FILES and resource.get("language") == ["en"]
                and resource.get("format") == "CSV" and resource.get("url")):
            found[name] = resource["url"]
    missing = sorted(set(OASIS_FILES) - set(found))
    if missing:
        raise ValueError(f"ressources absentes de l'API : {missing}")
    return found


def has_oasis_header(path):
    """Vrai si le fichier commence par le BOM UTF-8 et que l'en-tête cite OaSIS."""
    with open(path, "rb") as file:
        start = file.read(4096)
    return start.startswith(UTF8_BOM) and b"OaSIS" in start.split(b"\n")[0]


def main():
    parser = argparse.ArgumentParser(description="Téléchargement d'OaSIS")
    parser.add_argument("--force", action="store_true", help="retélécharge")
    args = parser.parse_args()

    urls = select_reference_files(fetch_resources(OASIS_PACKAGE_ID))
    for name, url in urls.items():
        target = REFERENCE_DIR / OASIS_FILES[name]
        if target.exists() and not args.force:
            print(f"{name} : déjà présent")
            continue
        download_file(url, target, has_oasis_header,
                      "en-tête inattendu (pas un CSV OaSIS en UTF-8 avec BOM)")
        print(f"{name} : téléchargé ({target.stat().st_size:,} octets)".replace(",", " "))


if __name__ == "__main__":
    main()
