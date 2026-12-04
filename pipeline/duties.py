"""Les tâches des métiers de la vitrine, tirées d'OaSIS (V2 « du signal à l'action »).

Usage : python pipeline/duties.py
(après python pipeline/reference.py et python pipeline/scores.py)

Lit le fichier « Fonctions principales 2025 v1.0 » d'OaSIS (EDSC, en français), réunit les
sous-profils de chaque code CNP et écrit src/lib/data/oasis-duties.json (commité) : toutes les
tâches des métiers de la vitrine, dans l'ordre d'OaSIS. Le fichier ne contient que le texte
officiel ; l'app choisit ensuite les tâches répétitives et la piste de solution
(src/lib/data/opportunity.ts).
"""

import csv
import json
import re

from load import DB_PATH, ROOT, connect
from reference import DUTIES_FILE, REFERENCE_DIR

DUTIES_PATH = ROOT / "src" / "lib" / "data" / "oasis-duties.json"
SOURCE = "OaSIS 2025 v1.0, Fonctions principales (EDSC)"
PROFILE = re.compile(r"\d{5}\.\d{2}")  # un profil OaSIS : code CNP + sous-profil (« 14101.01 »)


def read_duties(path):
    """Les lignes (profil, tâche) du fichier, dans son ordre.

    Le module csv gère les guillemets (une tâche peut contenir un point-virgule). Les 2 lignes
    d'en-tête (« Column1;Column2 », puis les titres) ne commencent pas par un profil : sautées.
    """
    with open(path, encoding="utf-8-sig", newline="") as file:
        return [(row[0].strip(), row[1].strip()) for row in csv.reader(file, delimiter=";")
                if len(row) >= 2 and PROFILE.fullmatch(row[0].strip()) and row[1].strip()]


def same_duty_key(duty):
    """La clé qui repère une tâche répétée d'un sous-profil à l'autre : sans majuscules,
    espaces multiples ni point final."""
    return re.sub(r"\s+", " ", duty).strip().rstrip(".").lower()


def group_by_code(rows):
    """{code CNP: [tâches]} : les sous-profils d'un code (14101.00, puis 14101.01…) réunis dans
    l'ordre des profils, puis du fichier. Une tâche répétée n'est gardée qu'une fois."""
    by_code, seen = {}, {}
    # sorted est stable : à profil égal, l'ordre du fichier est gardé
    for profile, duty in sorted(rows, key=lambda row: row[0]):
        code = profile[:5]
        key = same_duty_key(duty)
        if key in seen.setdefault(code, set()):
            continue
        seen[code].add(key)
        by_code.setdefault(code, []).append(duty)
    return by_code


def showcase_codes(con):
    """Les métiers de la vitrine (version principale, « unique »), par code."""
    return [row[0] for row in con.execute(
        "SELECT noc21_code FROM occupation_scores WHERE version = 'unique' AND is_showcase "
        "ORDER BY noc21_code").fetchall()]


def build_duties(rows, codes):
    """Le contenu du fichier : la source et les tâches de chaque métier de la vitrine.
    Un métier sans tâche arrête le script : la fiche ne doit jamais en manquer en silence."""
    by_code = group_by_code(rows)
    missing = [code for code in codes if code not in by_code]
    if missing:
        raise ValueError(f"Métiers de la vitrine sans tâches dans OaSIS : {missing}")
    return {"source": SOURCE, "duties": {code: by_code[code] for code in codes}}


def write_duties(data, path):
    """Clés triées et UTF-8 lisible : un 2ᵉ lancement sur les mêmes données donne le même fichier."""
    text = json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    path.write_text(text, encoding="utf-8")


def main():
    rows = read_duties(REFERENCE_DIR / DUTIES_FILE)
    data = build_duties(rows, showcase_codes(connect(DB_PATH)))
    write_duties(data, DUTIES_PATH)
    counts = sorted(len(d) for d in data["duties"].values())
    print(f"{len(counts)} métiers de la vitrine, de {counts[0]} à {counts[-1]} tâches "
          f"(médiane : {counts[len(counts) // 2]}).")
    print(f"Écrit : {DUTIES_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
