"""Le fichier d'édition du rapport « Où sont les opportunités d'automatisation » (V2).

Usage : python pipeline/report.py --edition 2026-12
(après python pipeline/scores.py et python pipeline/families.py)

Le rapport est une édition datée et figée : ce script relit les résultats déjà calculés dans
data/market.duckdb (pipeline/sql/report_edition.sql) et les écrit dans
src/lib/data/report-edition.json, commité. L'app rédige ensuite les phrases à partir de ce
fichier (src/lib/data/opportunities-report.ts) : chaque chiffre du rapport vient donc d'une
requête SQL. Le fichier ne garde que ce que le rapport lit.
"""

import argparse
import json
import math
import re

from load import DB_PATH, ROOT, SQL_DIR, connect

# Le premier mois de la pente observée à l'étape 5 (docs/projet.md, « Une pente, pas une
# cassure ») : on compte, mois par mois, les baisses de la part depuis ce mois.
TREND_START = "2025-11"
# Les mois anormaux, exclus des comparaisons de niveau : octobre 2026, environ 2 970 offres
# « inside sales representative » publiées par un même site partenaire (docs/projet.md).
ANOMALY_MONTHS = ["2026-10"]
EDITION_PATH = ROOT / "src" / "lib" / "data" / "report-edition.json"

MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
               "septembre", "octobre", "novembre", "décembre"]


def clean(value, digits):
    """Arrondit un nombre ; NULL, NaN et l'infini deviennent None (le JSON n'a pas d'infini)."""
    if value is None or not math.isfinite(value):
        return None
    return round(float(value), digits)


def share(value):
    return clean(value, 4)


def pct(value):
    return clean(value, 1)


def edition_label(edition_month):
    """« 2026-12 » → « Décembre 2026 »."""
    year, month = edition_month.split("-")
    return f"{MONTH_NAMES[int(month) - 1].capitalize()} {year}"


def rows(con, query):
    """Les lignes d'une requête, en dictionnaires (nom de colonne → valeur)."""
    cursor = con.execute(query)
    names = [d[0] for d in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def prepare(con):
    """Crée les tables de réglages, puis lance report_edition.sql."""
    con.execute("CREATE OR REPLACE TEMP TABLE report_settings AS SELECT ? AS trend_start",
                [TREND_START])
    con.execute("CREATE OR REPLACE TEMP TABLE report_anomaly_months (month VARCHAR)")
    con.executemany("INSERT INTO report_anomaly_months VALUES (?)", [[m] for m in ANOMALY_MONTHS])
    con.execute((SQL_DIR / "report_edition.sql").read_text(encoding="utf-8"))


def edition_block(con, edition_month):
    first, last, n_unique = con.execute(
        "SELECT strftime(min(first_posting_date), '%Y-%m'), strftime(max(first_posting_date), '%Y-%m'), "
        "(SELECT count(*) FROM unique_postings) FROM postings").fetchone()
    return {"edition_month": edition_month, "label": edition_label(edition_month),
            "first_month": first, "last_month": last, "n_postings_unique": n_unique}


def trend_block(con):
    raw = rows(con, "SELECT * FROM report_yearly ORDER BY year")
    yearly = [{"year": r["year"], "automatable_share": share(r["automatable_share"]),
               "control_share": share(r["control_share"])} for r in raw]

    def change(column):
        """L'évolution de la part entre la première et la dernière année, en %."""
        if len(raw) < 2 or not raw[0][column]:
            return None
        return pct(100 * (raw[-1][column] / raw[0][column] - 1))

    compared, declining = con.execute(
        "SELECT compared_months, declining_months FROM report_trend").fetchone()
    periods = rows(con, "SELECT period, month FROM report_period_months ORDER BY month")
    return {
        "yearly": yearly,
        "automatable_change_pct": change("automatable_share"),
        "control_change_pct": change("control_share"),
        "since_month": TREND_START,
        "compared_months": compared,
        "declining_months": declining,
        # les mois comparés dans chaque flux (« plus basse de … que de … dans les 2 sources »)
        "start_months": [p["month"] for p in periods if p["period"] == "start"],
        "end_months": [p["month"] for p in periods if p["period"] == "end"],
        "flows": [{"flow": r["flow"], "start_share": share(r["start_share"]),
                   "end_share": share(r["end_share"])}
                  for r in rows(con, "SELECT * FROM report_flows ORDER BY flow")],
    }


def showcase_block(con):
    occupations = rows(con, "SELECT * FROM report_showcase "
                            "ORDER BY change_pct DESC NULLS LAST, noc21_code")
    direct = dict(con.execute("SELECT noc21_code, n_direct_postings FROM report_direct_counts").fetchall())
    sectors = {}
    for r in rows(con, "SELECT * FROM report_occupation_sectors ORDER BY noc21_code, rank"):
        sectors.setdefault(r["noc21_code"], []).append({"sector": r["sector"], "share": share(r["share"])})
    return {
        "n_occupations": len(occupations),
        "occupations": [{
            "noc21_code": o["noc21_code"], "name": o["name"],
            "n_postings_12m": o["n_postings_12m"], "change_pct": pct(o["change_pct"]),
            # la page Tâches pondère l'évolution de ses métiers par ces offres
            "n_postings_prev_3m": o["n_postings_prev_3m"],
            # V2 : de quoi rédiger la fiche opportunité (pourquoi ce signal, où)
            "family_code": o["family_code"],
            "overall_score": pct(o["overall_score"]),
            "demand_score": pct(o["demand_score"]),
            "dynamic_score": pct(o["dynamic_score"]),
            "tension_score": pct(o["tension_score"]),
            "automation_score": pct(o["automation_score"]),
            "wage_change_pct": pct(o["wage_change"]),
            "n_direct_postings": direct.get(o["noc21_code"], 0),
            "top_sectors": sectors.get(o["noc21_code"], []),
        } for o in occupations],
    }


def families_block(con):
    """Le libellé de chaque famille (étape 11a), pour nommer celles du rapport."""
    return rows(con, "SELECT family_code, label FROM report_families ORDER BY family_code")


def build_edition(con, edition_month):
    """Tous les chiffres du rapport, dans la forme du fichier d'édition (un dict)."""
    prepare(con)
    return {
        "edition": edition_block(con, edition_month),
        "trend": trend_block(con),
        "showcase": showcase_block(con),
        "families": families_block(con),
    }


def write_edition(edition, path):
    """Écrit le fichier d'édition : clés triées et UTF-8 lisible, pour qu'un 2ᵉ lancement sur
    les mêmes données donne exactement le même fichier (et un diff Git lisible)."""
    text = json.dumps(edition, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    path.write_text(text, encoding="utf-8")


def edition_month(value):
    """Vérifie l'argument --edition : AAAA-MM, avec un mois de 01 à 12."""
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
        raise argparse.ArgumentTypeError("format attendu : AAAA-MM, par exemple 2026-12")
    return value


def print_summary(e):
    """Les chiffres de la synthèse, pour les relire avant de commiter le fichier."""
    t, s = e["trend"], e["showcase"]
    print(f"Édition {e['edition']['label']} : données de {e['edition']['first_month']} "
          f"à {e['edition']['last_month']}, {e['edition']['n_postings_unique']:,} offres uniques.")
    print(f"Part des automatisables : {t['automatable_change_pct']} % ; témoin : "
          f"{t['control_change_pct']} % (de {t['yearly'][0]['year']} à {t['yearly'][-1]['year']}).")
    print(f"Depuis {t['since_month']} : {t['declining_months']} baisses sur "
          f"{t['compared_months']} mois. Flux (début → fin) : " + " ; ".join(
              f"{f['flow']} {f['start_share']} → {f['end_share']}" for f in t["flows"]))
    ranked = [o for o in s["occupations"] if o["overall_score"] is not None]
    print(f"Vitrine : {s['n_occupations']} métiers, dont {len(ranked)} classés ; "
          f"{len(e['families'])} familles.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Écrit le fichier d'édition du rapport.")
    parser.add_argument("--edition", required=True, type=edition_month,
                        help="le mois de l'édition, AAAA-MM (par exemple 2026-12)")
    args = parser.parse_args(argv)
    con = connect(DB_PATH)
    edition = build_edition(con, args.edition)
    write_edition(edition, EDITION_PATH)
    print_summary(edition)
    print(f"\nÉcrit : {EDITION_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
