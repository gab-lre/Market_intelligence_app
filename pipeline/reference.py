"""Téléchargement des référentiels OaSIS 2025 v1.0 (EDSC) : les 2 fichiers de l'indice en
anglais, et les tâches de chaque métier (« Fonctions principales ») en français, le texte que
l'app affiche (V2).

Usage :
    python pipeline/reference.py           # les fichiers manquants
    python pipeline/reference.py --force   # retélécharge

Licence : Licence du gouvernement ouvert – Canada.
"""

import argparse
import re
from pathlib import Path

from download import UTF8_BOM, download_file, fetch_resources

OASIS_PACKAGE_ID = "10ce43bd-fb58-4969-806b-4bffebc87bec"
REFERENCE_DIR = Path(__file__).resolve().parent.parent / "data" / "reference"
DUTIES_FILE = "oasis_main_duties_fr.csv"
# (nom anglais de la ressource dans l'API, langue) -> nom du fichier dans data/reference/
OASIS_FILES = {
    ("Work Activities 2025 v1.0", "en"): "oasis_work_activities.csv",
    ("Work Context 2025 v1.0", "en"): "oasis_work_context.csv",
    ("Main Duties 2025 v1.0", "fr"): DUTIES_FILE,
}


def select_reference_files(resources):
    """Renvoie {(nom de ressource, langue): url} pour les 3 fichiers OaSIS.

    Lève ValueError si l'un d'eux manque : on ne devine jamais une URL.
    """
    found = {}
    for resource in resources:
        name = resource.get("name_translated", {}).get("en", "")
        languages = resource.get("language") or []
        key = (name, languages[0] if len(languages) == 1 else None)
        if key in OASIS_FILES and resource.get("format") == "CSV" and resource.get("url"):
            found[key] = resource["url"]
    missing = sorted(set(OASIS_FILES) - set(found))
    if missing:
        raise ValueError(f"ressources absentes de l'API : {missing}")
    return found


def has_oasis_header(path):
    """Vrai si le fichier commence par le BOM UTF-8 et que l'en-tête cite OaSIS."""
    with open(path, "rb") as file:
        start = file.read(4096)
    return start.startswith(UTF8_BOM) and b"OaSIS" in start.split(b"\n")[0]


def has_duties_rows(path):
    """Vrai si le fichier des tâches commence par le BOM UTF-8 et contient une ligne de tâche
    (« 14111.00;… »). Son en-tête (« Column1;Column2 ») ne cite pas OaSIS."""
    with open(path, "rb") as file:
        start = file.read(4096)
    return start.startswith(UTF8_BOM) and re.search(rb"\n\d{5}\.\d{2};", start) is not None


def main():
    parser = argparse.ArgumentParser(description="Téléchargement d'OaSIS")
    parser.add_argument("--force", action="store_true", help="retélécharge")
    args = parser.parse_args()

    urls = select_reference_files(fetch_resources(OASIS_PACKAGE_ID))
    for (name, language), url in urls.items():
        target = REFERENCE_DIR / OASIS_FILES[(name, language)]
        label = f"{name} ({language})"
        if target.exists() and not args.force:
            print(f"{label} : déjà présent")
            continue
        if target.name == DUTIES_FILE:
            download_file(url, target, has_duties_rows,
                          "contenu inattendu (pas le CSV des tâches OaSIS en UTF-8 avec BOM)")
        else:
            download_file(url, target, has_oasis_header,
                          "en-tête inattendu (pas un CSV OaSIS en UTF-8 avec BOM)")
        print(f"{label} : téléchargé ({target.stat().st_size:,} octets)".replace(",", " "))


if __name__ == "__main__":
    main()
