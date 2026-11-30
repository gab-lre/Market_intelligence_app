"""Chargement des fichiers mensuels dans la base DuckDB locale (étape 3).

Usage :
    python pipeline/load.py              # tous les mois de data/raw/
    python pipeline/load.py --limit 3    # les 3 mois les plus récents
    python pipeline/load.py --month 2024-07

Recharger un mois le remplace en entier : jamais de doublon (idempotence).
"""

import argparse
import codecs
import re
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
DB_PATH = ROOT / "data" / "market.duckdb"
SQL_DIR = Path(__file__).resolve().parent / "sql"

BLOCK_SIZE = 1024 * 1024  # on lit les gros fichiers 1 Mo à la fois
UTF16_BOM = b"\xff\xfe"
UTF8_BOM = b"\xef\xbb\xbf"
ID_COLUMN = "WIC Job Location Snapshot ID"  # absente de juin à septembre 2024

# Pour chaque format : séparateur, encodage lu par DuckDB, encodage pour compter
# les lignes en Python. Le Windows-1252 est d'abord converti en UTF-8.
FORMATS = {
    "tsv_utf16": ("\t", "utf-16", "utf-16"),
    "csv_utf8": (",", "utf-8", "utf-8-sig"),
    "csv_cp1252": (",", "utf-8", "utf-8"),
}

# Colonne de la table postings <- colonne du fichier (choisie par son nom)
TEXT_COLUMNS = {
    "job_title": "Job Title",
    "original_job_title": "Original Job Title",
    "noc21_code": "NOC21 Code",
    "naics": "NAICS",
    "province": "Province/Territory",
    "city": "City",
    "economic_region": "Economic  Region",  # 2 espaces dans le fichier
    "employment_type": "Employment Type",
    "telework": "Employment Term Telework",
    "salary_per": "Salary Per",
}
RAW_COLUMNS = {  # gardées en texte, converties après les contrôles
    "raw_date": "First Posting Date",
    "raw_vacancy": "Vacancy Count",
    "raw_external": "External Indicator",
    "raw_salary_min": "Salary Minimum",
    "raw_salary_max": "Salary Maximum",
}


class LoadError(Exception):
    """Un fichier illisible ou un contrôle qui échoue : le mois est annulé."""


def connect(db_path=DB_PATH):
    """Ouvre la base et crée les tables, les macros et les vues si besoin."""
    con = duckdb.connect(str(db_path))
    for name in ["schema.sql", "macros.sql", "republications.sql", "unique_postings.sql"]:
        con.execute((SQL_DIR / name).read_text(encoding="utf-8"))
    return con


def is_utf8(path):
    """Vrai si tout le fichier se décode en UTF-8 (lu par blocs)."""
    decoder = codecs.getincrementaldecoder("utf-8")()
    try:
        with open(path, "rb") as file:
            while block := file.read(BLOCK_SIZE):
                decoder.decode(block)
        decoder.decode(b"", final=True)
    except UnicodeDecodeError:
        return False
    return True


def detect_format(path):
    """Renvoie 'tsv_utf16', 'csv_utf8' ou 'csv_cp1252'.

    - FF FE au début : TSV en UTF-16, avec des tabulations dans l'en-tête ;
    - sinon, la première ligne doit commencer par « Job Title, » (CSV de 2024).
      Avec un BOM UTF-8, ou si tout le fichier se décode en UTF-8 : csv_utf8.
      Sinon : Windows-1252 (l'en-tête est en ASCII, les accents sont plus loin).
    """
    with open(path, "rb") as file:
        start = file.read(4096)
    if start.startswith(UTF16_BOM):
        first_line = start.decode("utf-16", errors="ignore").split("\n")[0]
        if "\t" in first_line:
            return "tsv_utf16"
    elif start.removeprefix(UTF8_BOM).startswith(b"Job Title,"):
        if start.startswith(UTF8_BOM) or is_utf8(path):
            return "csv_utf8"
        return "csv_cp1252"
    raise LoadError(f"{path.name} : format inconnu (début : {start[:30]!r})")


def convert_cp1252_to_utf8(source, target):
    """Copie un fichier Windows-1252 en UTF-8, par blocs (jamais latin-1)."""
    try:
        with open(source, encoding="cp1252", newline="") as src, \
                open(target, "w", encoding="utf-8", newline="") as dst:
            while block := src.read(BLOCK_SIZE):
                dst.write(block)
    except UnicodeDecodeError as error:
        raise LoadError(f"{source.name} : octet invalide en Windows-1252 ({error})")


def count_data_lines(path, encoding):
    """Compte les lignes du fichier, sans l'en-tête, indépendamment de DuckDB."""
    lines, last_char = 0, "\n"
    with open(path, encoding=encoding, newline="") as file:
        while block := file.read(BLOCK_SIZE):
            lines += block.count("\n")
            last_char = block[-1]
    if last_char != "\n":  # dernière ligne sans retour à la ligne
        lines += 1
    return lines - 1


def stage_file(con, path, file_format, has_id):
    """Lit le fichier dans une table temporaire « staged » (texte nettoyé)."""
    delim, encoding, _ = FORMATS[file_format]
    columns = [f'clean_value("{ID_COLUMN}") AS posting_id' if has_id
               else "NULL AS posting_id"]
    for target, source in {**TEXT_COLUMNS, **RAW_COLUMNS}.items():
        columns.append(f'clean_value("{source}") AS {target}')
    con.execute(
        f"CREATE OR REPLACE TEMP TABLE staged AS SELECT {', '.join(columns)} "
        f"FROM read_csv(?, delim = '{delim}', encoding = '{encoding}', "
        "header = true, all_varchar = true)",
        [str(path)],
    )


# Contrôles sur la table staged : chaque compte doit être nul
CHECKS_SQL = """
SELECT
    count(*) FILTER (WHERE raw_date IS NOT NULL AND parse_date(raw_date) IS NULL)
        AS unparsed_dates,
    count(*) FILTER (WHERE strftime(parse_date(raw_date), '%Y-%m') <> $month)
        AS dates_outside_month,
    count(*) FILTER (WHERE raw_vacancy IS NOT NULL
                     AND TRY_CAST(raw_vacancy AS INTEGER) IS NULL) AS bad_vacancy_count,
    count(*) FILTER (WHERE raw_salary_min IS NOT NULL
                     AND TRY_CAST(raw_salary_min AS DOUBLE) IS NULL) AS bad_salary_min,
    count(*) FILTER (WHERE raw_salary_max IS NOT NULL
                     AND TRY_CAST(raw_salary_max AS DOUBLE) IS NULL) AS bad_salary_max,
    count(*) FILTER (WHERE raw_external IS NULL OR raw_external NOT IN ('0', '1'))
        AS bad_is_external,
    count(posting_id) - count(DISTINCT posting_id) AS duplicate_posting_ids
FROM staged
"""

INSERT_SQL = """
INSERT INTO postings
SELECT
    $month, posting_id, job_title, original_job_title, noc21_code,
    parse_date(raw_date), TRY_CAST(raw_vacancy AS INTEGER), naics,
    raw_external = '1', province, city, economic_region, employment_type,
    telework, salary_per, salary_min, salary_max,
    content_key(job_title, original_job_title, noc21_code, city, province,
                salary_min, salary_max, salary_per),
    $format
FROM (
    SELECT *, TRY_CAST(raw_salary_min AS DOUBLE) AS salary_min,
              TRY_CAST(raw_salary_max AS DOUBLE) AS salary_max
    FROM staged
)
"""


def run_checks(con, month):
    """Lance les contrôles et lève LoadError si un compte n'est pas nul."""
    result = con.execute(CHECKS_SQL, {"month": month})
    names = [column[0] for column in result.description]
    counts = dict(zip(names, result.fetchone()))
    failed = {name: count for name, count in counts.items() if count}
    if failed:
        raise LoadError(f"{month} : contrôles échoués {failed}")
    return counts


def load_month(con, month, raw_dir=RAW_DIR):
    """Remplace le mois dans postings, dans une seule transaction.

    Renvoie un résumé {month, rows, format, seconds}. En cas d'échec d'un
    contrôle : ROLLBACK (la base reste comme avant) et LoadError.
    """
    started = time.perf_counter()
    path = Path(raw_dir) / f"{month}.csv"
    if not path.exists():
        raise LoadError(f"{month} : fichier {path} introuvable")
    file_format = detect_format(path)

    with tempfile.TemporaryDirectory() as tmp_dir:
        if file_format == "csv_cp1252":
            converted = Path(tmp_dir) / f"{month}.csv"
            convert_cp1252_to_utf8(path, converted)
            path = converted
        expected_rows = count_data_lines(path, FORMATS[file_format][2])
        has_id = file_format == "tsv_utf16"

        con.execute("BEGIN TRANSACTION")
        try:
            stage_file(con, path, file_format, has_id)
            checks = run_checks(con, month)
            con.execute("DELETE FROM postings WHERE month = ?", [month])
            con.execute(INSERT_SQL, {"month": month, "format": file_format})
            rows = con.execute(
                "SELECT count(*) FROM postings WHERE month = ?", [month]
            ).fetchone()[0]
            if rows != expected_rows:
                raise LoadError(f"{month} : {rows} lignes insérées, "
                                f"{expected_rows} lignes dans le fichier")
            seconds = round(time.perf_counter() - started, 1)
            con.execute(
                "INSERT INTO load_runs VALUES (?, ?, ?, ?, ?)",
                [month, datetime.now(timezone.utc).replace(tzinfo=None), rows,
                 file_format, seconds],
            )
            con.execute("DROP TABLE staged")
            con.execute("COMMIT")
        except (duckdb.Error, LoadError) as error:
            con.execute("ROLLBACK")
            if isinstance(error, LoadError):
                raise
            raise LoadError(f"{month} : erreur DuckDB ({error})") from error

    return {"month": month, "rows": rows, "format": file_format,
            "seconds": seconds, "checks": checks}


def available_months(raw_dir=RAW_DIR):
    """Les mois présents dans data/raw/, du plus récent au plus ancien."""
    names = [path.stem for path in Path(raw_dir).glob("*.csv")]
    return sorted((name for name in names if re.fullmatch(r"\d{4}-\d{2}", name)),
                  reverse=True)


def main():
    parser = argparse.ArgumentParser(description="Chargement dans DuckDB")
    parser.add_argument("--limit", type=int, help="les N mois les plus récents")
    parser.add_argument("--month", help="un seul mois, au format AAAA-MM")
    args = parser.parse_args()

    months = available_months()
    if args.month:
        if args.month not in months:
            parser.error(f"mois {args.month} absent de {RAW_DIR}")
        months = [args.month]
    if args.limit:
        months = months[: args.limit]

    con = connect()
    errors = []
    for month in months:
        print(f"{month} ...", flush=True)
        try:
            run = load_month(con, month)
        except LoadError as error:
            errors.append(str(error))
            print(f"  ERREUR, mois annulé : {error}")
            continue
        print(f"  {run['rows']:,} lignes ({run['format']}) en {run['seconds']} s"
              .replace(",", " "))
        checks = run["checks"]
        print(f"  conversions ratées : vacancy_count {checks['bad_vacancy_count']}, "
              f"salary_min {checks['bad_salary_min']}, "
              f"salary_max {checks['bad_salary_max']}")

    print("\nRapport par mois")
    con.sql((SQL_DIR / "report.sql").read_text(encoding="utf-8")).show(max_rows=60, max_width=250)
    if errors:
        print(f"{len(errors)} mois en erreur :")
        for error in errors:
            print(f"  - {error}")
        sys.exit(1)


if __name__ == "__main__":
    main()
