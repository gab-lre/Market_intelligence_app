"""Collecte des fichiers mensuels du Guichet-Emplois (en anglais seulement).

Usage :
    python pipeline/download.py              # tous les mois manquants
    python pipeline/download.py --limit 2    # les 2 mois les plus récents
    python pipeline/download.py --month 2023-01
    python pipeline/download.py --month 2023-01 --force   # retélécharge
"""

import argparse
import csv
import hashlib
import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

# On ne devine jamais les URL : on demande la liste des fichiers à l'API CKAN
API_URL = "https://open.canada.ca/data/api/3/action/package_show?id="
JOB_BANK_PACKAGE_ID = "ea639e28-c0fc-48bf-b5dd-b8899bd43072"
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"
MANIFEST_PATH = RAW_DIR / "manifest.csv"
MANIFEST_COLUMNS = ["month", "url", "size_bytes", "sha256", "downloaded_at"]

TIMEOUT_SECONDS = 120
MAX_ATTEMPTS = 3
UTF16_HEADER = b"\xff\xfe"  # les 2 premiers octets d'un fichier UTF-16
UTF8_BOM = b"\xef\xbb\xbf"  # marque facultative au début d'un fichier UTF-8
# De juin à septembre 2024, les fichiers sont des CSV en UTF-8 qui
# commencent par « Job Title » (sans la colonne WIC Job Location Snapshot ID)
FIRST_COLUMNS = (b"WIC Job Location Snapshot ID", b"Job Title")

MONTHS = {
    "January": 1, "February": 2, "March": 3, "April": 4, "May": 5, "June": 6,
    "July": 7, "August": 8, "September": 9, "October": 10, "November": 11,
    "December": 12,
}


def fetch_resources(package_id=JOB_BANK_PACKAGE_ID):
    """Appelle l'API et renvoie la liste des ressources (une par fichier)."""
    with urllib.request.urlopen(API_URL + package_id, timeout=TIMEOUT_SECONDS) as response:
        data = json.load(response)
    return data["result"]["resources"]


def parse_month(name):
    """Transforme « October 2026 Job Postings… » en « 2026-10 »."""
    words = name.split()
    if len(words) < 2 or words[0] not in MONTHS or not words[1].isdigit():
        raise ValueError(f"Nom de ressource inattendu, mois introuvable : {name!r}")
    return f"{words[1]}-{MONTHS[words[0]]:02d}"


def select_monthly_files(resources):
    """Garde les CSV en anglais qui ont une URL (fonction pure, sans réseau).

    Renvoie (files, skipped) :
    - files : liste de {"month": "AAAA-MM", "url": ...}, du plus récent au plus ancien ;
    - skipped : liste de (nom, raison) pour les ressources anglaises écartées.
    Les ressources françaises sont écartées sans être signalées : elles
    contiennent les mêmes offres que les anglaises.
    """
    files = []
    skipped = []
    for resource in resources:
        if resource.get("language") != ["en"]:
            continue
        name = resource.get("name_translated", {}).get("en", "")
        if resource.get("format") != "CSV":
            skipped.append((name, f"format {resource.get('format')}"))
        elif not resource.get("url"):
            skipped.append((name, "URL vide"))
        else:
            try:
                files.append({"month": parse_month(name), "url": resource["url"]})
            except ValueError as error:
                skipped.append((name, str(error)))
    files.sort(key=lambda file: file["month"], reverse=True)
    return files, skipped


def has_valid_header(path):
    """Vrai si le fichier ressemble à des données du Guichet-Emplois.

    Deux formats existent : UTF-16 (commence par FF FE) ou, pour quelques
    mois, UTF-8 (commence par un nom de colonne connu). Une page d'erreur
    HTML (« <html>… ») est donc rejetée.
    """
    with open(path, "rb") as file:
        start = file.read(64)
    if start.startswith(UTF16_HEADER):
        return True
    return start.removeprefix(UTF8_BOM).startswith(FIRST_COLUMNS)


def download_month(month, url, force=False):
    """Télécharge un mois dans data/raw/AAAA-MM.csv.

    Renvoie "téléchargé" ou "déjà présent". Lève une erreur en cas d'échec.
    """
    target = RAW_DIR / f"{month}.csv"
    if target.exists() and not force:
        return "déjà présent"
    sha256 = download_file(
        url, target, has_valid_header,
        "en-tête inattendu (ni UTF-16, ni CSV du Guichet-Emplois)",
    )
    record_in_manifest(month, url, target.stat().st_size, sha256)
    return "téléchargé"


def download_file(url, target, is_valid, invalid_message):
    """Télécharge url dans target (3 essais) et renvoie son empreinte sha256.

    Le fichier n'est renommé en target que si is_valid(fichier) est vrai ;
    sinon il est supprimé et ValueError(invalid_message) est levée.
    """
    # On écrit d'abord dans un .part : un téléchargement coupé ne laisse
    # jamais un fichier incomplet sous le nom définitif
    part = target.with_name(target.name + ".part")
    target.parent.mkdir(parents=True, exist_ok=True)

    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            sha256 = hashlib.sha256()
            # urlopen suit tout seul la redirection (302) vers le stockage Azure
            with urllib.request.urlopen(url, timeout=TIMEOUT_SECONDS) as response:
                with open(part, "wb") as file:
                    while chunk := response.read(1024 * 1024):  # 1 Mo à la fois
                        file.write(chunk)
                        sha256.update(chunk)
            break
        except OSError as error:  # erreur réseau ou délai dépassé
            if attempt == MAX_ATTEMPTS:
                part.unlink(missing_ok=True)
                raise
            pause = 5 * attempt  # pause croissante : 5 s, puis 10 s
            print(f"  essai {attempt} échoué ({error}), nouvel essai dans {pause} s")
            time.sleep(pause)

    if not is_valid(part):
        part.unlink()
        raise ValueError(invalid_message)

    part.replace(target)
    return sha256.hexdigest()


def record_in_manifest(month, url, size_bytes, sha256, manifest_path=MANIFEST_PATH):
    """Écrit la ligne du mois dans le journal des téléchargements.

    Une seule ligne par mois : si le mois est déjà présent (retéléchargement
    avec --force), son ancienne ligne est remplacée.
    """
    rows = []
    if manifest_path.exists():
        with open(manifest_path, newline="", encoding="utf-8") as file:
            rows = [row for row in csv.DictReader(file) if row["month"] != month]
    downloaded_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    rows.append({
        "month": month, "url": url, "size_bytes": size_bytes,
        "sha256": sha256, "downloaded_at": downloaded_at,
    })
    rows.sort(key=lambda row: row["month"], reverse=True)  # du plus récent au plus ancien
    with open(manifest_path, "w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=MANIFEST_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description="Collecte du Guichet-Emplois")
    parser.add_argument("--limit", type=int, help="les N mois les plus récents")
    parser.add_argument("--month", help="un seul mois, au format AAAA-MM")
    parser.add_argument("--force", action="store_true", help="retélécharge")
    args = parser.parse_args()

    files, skipped = select_monthly_files(fetch_resources())
    if args.month:
        files = [file for file in files if file["month"] == args.month]
        if not files:
            parser.error(f"mois {args.month} absent de l'API")
    if args.limit:
        files = files[: args.limit]

    downloaded, present, errors = [], [], []
    # Un fichier à la fois, pour ne pas surcharger le serveur
    for file in files:
        print(f"{file['month']} ...", flush=True)
        try:
            status = download_month(file["month"], file["url"], args.force)
        except (OSError, ValueError) as error:
            errors.append((file["month"], str(error)))
            print(f"  erreur : {error}")
            continue
        (downloaded if status == "téléchargé" else present).append(file["month"])
        print(f"  {status}")

    print("\nRésumé")
    print(f"  téléchargés    : {len(downloaded)}")
    print(f"  déjà présents  : {len(present)}")
    print(f"  ignorés        : {len(skipped)}")
    for name, reason in skipped:
        print(f"    - {name} ({reason})")
    print(f"  en erreur      : {len(errors)}")
    for month, reason in errors:
        print(f"    - {month} : {reason}")


if __name__ == "__main__":
    main()
