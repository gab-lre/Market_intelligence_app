"""Indice d'automatisabilité des métiers CNP, à partir d'OaSIS (étape 4).

Usage : python pipeline/automation.py
(après python pipeline/load.py et python pipeline/reference.py)

Crée dans data/market.duckdb les tables noc_names, oasis_profiles et
occupations, puis affiche le rapport (couverture, classement, robustesse).
"""

from pathlib import Path

from load import DB_PATH, RAW_DIR, SQL_DIR, available_months, connect, detect_format
from reference import REFERENCE_DIR

# Pour chaque fichier OaSIS : la colonne du code (son nom change d'un fichier
# à l'autre), puis colonne de oasis_profiles <- colonne du fichier (notes de 0 à 5)
OASIS_COLUMNS = {
    "oasis_work_activities.csv": ("Code OaSIS", {
        "processing_information": "Processing Information",
        "documenting_information": "Documenting and Recording Information",
        "thinking_creatively": "Thinking Creatively",
        "assisting_caring": "Assisting and Caring for Others",
        "interpersonal_relationships":
            "Establishing and Maintaining Interpersonal Relationships",
        "making_decisions": "Making Decisions",
        "physical_activities": "Performing Physical Activities",
        "handling_objects": "Handling and Manipulating Objects",
    }),
    "oasis_work_context.csv": ("OaSIS Code - Final", {
        "tasks_repetition": "Tasks Repetition (Importance)",
        "freedom_decisions":
            "Freedom to Make Decisions (Degree of Freedom to Make Decisions)",
        "structured_work":
            "Structured vs Unstruct. Work (Freedom to Determine Priorities)",
        "automation_degree": "Automation (Degree of Automation)",
    }),
}


class ReferenceError(Exception):
    """Un référentiel incohérent : le calcul n'est pas lancé."""


def build_noc_names(con, path):
    """Crée noc_names (code, nom, source du nom, FEER, grande catégorie).

    Le nom vient d'un mois TSV du Guichet-Emplois (name_source = 'job_bank').
    Les codes OaSIS absents de ce mois prennent le libellé OaSIS du sous-profil
    « .00 », ou du plus petit sous-profil s'il n'y a pas de « .00 » ('oasis').
    À lancer après load_oasis.

    Le code CNP 2021 a 5 chiffres : le 1er est la grande catégorie (domaine),
    le 2e est la catégorie FEER (0 et 1 : gestion ou université, 2 : collège,
    3 : formation professionnelle, 4 : secondaire, 5 : aucune).
    """
    con.execute("""
        CREATE OR REPLACE TABLE noc_names AS
        WITH job_bank AS (
            SELECT DISTINCT clean_value("NOC21 Code") AS noc21_code,
                            clean_value("NOC21 Code Name") AS noc21_name
            FROM read_csv(?, delim = '\t', encoding = 'utf-16', header = true,
                          all_varchar = true)
            WHERE clean_value("NOC21 Code") IS NOT NULL
        ),
        oasis AS (  -- arg_min : le libellé du plus petit oasis_code (« .00 » en premier)
            SELECT noc21_code, arg_min(oasis_label, oasis_code) AS noc21_name
            FROM oasis_profiles
            WHERE noc21_code NOT IN (SELECT noc21_code FROM job_bank)
            GROUP BY noc21_code
        )
        SELECT noc21_code, noc21_name, name_source,
               CAST(substr(noc21_code, 2, 1) AS INTEGER) AS teer,
               CAST(substr(noc21_code, 1, 1) AS INTEGER) AS broad_category
        FROM (SELECT *, 'job_bank' AS name_source FROM job_bank
              UNION ALL
              SELECT *, 'oasis' FROM oasis)
    """, [str(path)])
    rows, codes = con.execute(
        "SELECT count(*), count(DISTINCT noc21_code) FROM noc_names"
    ).fetchone()
    if rows != codes:  # un code avec 2 noms différents
        raise ReferenceError(f"noc_names : {rows} paires pour {codes} codes")
    return codes


def read_oasis(path, code_column, notes):
    """SELECT qui lit un fichier OaSIS : le code du profil, son libellé et les notes."""
    columns = [f'TRY_CAST("{source}" AS DOUBLE) AS {target}'
               for target, source in notes.items()]
    return (f'SELECT trim("{code_column}") AS oasis_code, '
            f'trim("OaSIS Label - Final") AS label, {", ".join(columns)} '
            f"FROM read_csv('{path}', delim = ';', header = true, all_varchar = true)")


def load_oasis(con, reference_dir=REFERENCE_DIR):
    """Crée oasis_profiles : un profil OaSIS (« 14111.00 ») par ligne, 12 notes.

    Contrôles : code au format 5 chiffres, point, 2 chiffres ; profil présent
    dans les 2 fichiers ; toutes les notes sont des nombres entre 0 et 5.
    """
    selects = []
    for name, (code_column, notes) in OASIS_COLUMNS.items():
        path = Path(reference_dir) / name
        if not path.exists():
            raise ReferenceError(f"{path} introuvable : lance pipeline/reference.py")
        selects.append(read_oasis(path, code_column, notes))

    # FULL JOIN : un profil absent d'un des 2 fichiers garde des notes NULL,
    # et le contrôle ci-dessous le signale
    con.execute(f"""
        CREATE OR REPLACE TABLE oasis_profiles AS
        SELECT oasis_code, left(oasis_code, 5) AS noc21_code,  -- 14111.01 -> 14111
               activities.label AS oasis_label,
               activities.* EXCLUDE (oasis_code, label),
               context.* EXCLUDE (oasis_code, label)
        FROM ({selects[0]}) AS activities
        FULL JOIN ({selects[1]}) AS context USING (oasis_code)
    """)
    notes = [note for _, columns in OASIS_COLUMNS.values() for note in columns]
    invalid_notes = " + ".join(
        f"count(*) FILTER (WHERE {note} IS NULL OR {note} NOT BETWEEN 0 AND 5)"
        for note in notes
    )
    profiles, bad_codes, invalid = con.execute(f"""
        SELECT count(*),
               count(*) FILTER (WHERE NOT regexp_matches(oasis_code, '^\\d{{5}}\\.\\d{{2}}$')),
               {invalid_notes}
        FROM oasis_profiles
    """).fetchone()
    if bad_codes or invalid:
        raise ReferenceError(
            f"oasis_profiles : {bad_codes} codes mal formés, {invalid} notes absentes "
            "ou hors de 0 à 5 (ou profil présent dans un seul fichier)")
    return profiles


def latest_tsv_month(raw_dir=RAW_DIR):
    """Le fichier du mois le plus récent au format TSV (pour noc_names)."""
    for month in available_months(raw_dir):
        path = Path(raw_dir) / f"{month}.csv"
        if detect_format(path) == "tsv_utf16":
            return path
    raise ReferenceError(f"aucun mois TSV dans {raw_dir}")


def compute_index(con):
    """Crée occupation_zscores et occupations (voir automation_index.sql)."""
    con.execute((SQL_DIR / "automation_index.sql").read_text(encoding="utf-8"))
    codes, invalid = con.execute(
        "SELECT count(*), count(*) FILTER (WHERE automation_index IS NULL "
        "OR isnan(automation_index)) FROM occupations"
    ).fetchone()
    if invalid:  # une note identique pour tous les codes : écart-type nul
        raise ReferenceError(f"occupations : {invalid} indices invalides (NULL ou NaN)")
    return codes


# Offres des 12 derniers mois chargés, par code CNP
RECENT_SQL = """
    WITH recent AS (
        SELECT noc21_code, count(*) AS postings_12m FROM postings
        WHERE month IN (SELECT DISTINCT month FROM postings ORDER BY month DESC LIMIT 12)
        GROUP BY noc21_code
    )
    SELECT noc21_code, noc21_name, teer, round(automation_index, 2) AS idx,
           automation_percentile AS pct, round(automation_degree, 2) AS automation,
           coalesce(postings_12m, 0) AS postings_12m
    FROM occupations LEFT JOIN recent USING (noc21_code)
"""

REPORT = [
    ("Couverture : part des offres (tout l'historique) dont le code a un indice", """
        SELECT count(*) AS postings,
               count(*) FILTER (WHERE noc21_code IN (SELECT noc21_code FROM occupations))
                   AS with_index,
               round(100.0 * with_index / count(*), 2) AS pct_all,
               round(100.0 * with_index / count(noc21_code), 2) AS pct_with_noc
        FROM postings
    """),
    ("Codes présents dans les offres mais absents d'OaSIS", """
        SELECT noc21_code, count(*) AS postings FROM postings
        WHERE noc21_code NOT IN (SELECT noc21_code FROM occupations)
        GROUP BY noc21_code ORDER BY postings DESC
    """),
    ("Top 30", RECENT_SQL + " ORDER BY automation_index DESC LIMIT 30"),
    ("10 derniers", RECENT_SQL + " ORDER BY automation_index LIMIT 10"),
]

# Robustesse : corrélation de Spearman = corr() appliquée aux rangs
SPEARMAN_SQL = """
    WITH ranks AS (
        SELECT rank() OVER (ORDER BY automation_index) AS rank_index,
               rank() OVER (ORDER BY rc) AS rank_rc,
               rank() OVER (ORDER BY rc - nr) AS rank_rc_nr,
               rank() OVER (ORDER BY rc - nr - ma) AS rank_weights_1
        FROM occupations
    )
    SELECT round(corr(rank_index, rank_rc), 3), round(corr(rank_index, rank_rc_nr), 3),
           round(corr(rank_index, rank_weights_1), 3)
    FROM ranks
"""


def print_report(con):
    for title, sql in REPORT:
        print(f"\n{title}")
        con.sql(sql).show(max_rows=40, max_width=250)
    rc_only, rc_minus_nr, weights_1 = con.execute(SPEARMAN_SQL).fetchone()
    print("\nRobustesse (corrélation de Spearman avec l'indice)")
    for name, value in [("RC seul", rc_only), ("RC − NR (sans le manuel)", rc_minus_nr),
                        ("RC − NR − MA (poids de 1)", weights_1)]:
        warning = "  ⚠️ < 0,8 : l'indice dépend de ce choix" if value < 0.8 else ""
        print(f"  {name:26} {value}{warning}")


def main():
    con = connect(DB_PATH)
    print(f"oasis_profiles : {load_oasis(con)} profils OaSIS")
    source = latest_tsv_month()
    print(f"noc_names : {build_noc_names(con, source)} codes CNP (source : {source.name})")
    print(f"occupations : {compute_index(con)} codes avec un indice")
    print_report(con)


if __name__ == "__main__":
    main()
