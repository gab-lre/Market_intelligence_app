"""Les familles de tâches des métiers de la vitrine (étape 11).

Usage : python pipeline/families.py
(après python pipeline/reference.py et python pipeline/scores.py)

Charge les 39 activités de travail d'OaSIS (une ligne par code et par activité), puis
lance pipeline/sql/families.sql. Tables créées : oasis_activities, family_labels,
activity_labels, activity_zscores, occupation_families, task_families.
"""

from load import DB_PATH, SQL_DIR, connect
from reference import REFERENCE_DIR

ACTIVITIES_FILE = "oasis_work_activities.csv"
CODE_COLUMN = "Code OaSIS"
LABEL_COLUMN = "OaSIS Label - Final"


def load_activities(con, reference_dir=REFERENCE_DIR):
    """Crée oasis_activities : une ligne par code CNP et par activité, note moyenne des sous-profils.

    UNPIVOT fait passer le fichier du format large (une colonne par activité) au format
    long (une ligne par activité) : plus simple pour calculer un z-score par activité.
    """
    path = reference_dir / ACTIVITIES_FILE
    con.execute(f"""
        CREATE OR REPLACE TABLE oasis_activities AS
        WITH long AS (
            UNPIVOT (SELECT * EXCLUDE ("{LABEL_COLUMN}")
                     FROM read_csv('{path}', delim = ';', header = true, all_varchar = true))
            ON COLUMNS(* EXCLUDE ("{CODE_COLUMN}"))
            INTO NAME activity VALUE note
        )
        SELECT left(trim("{CODE_COLUMN}"), 5) AS noc21_code,  -- « 14111.01 » → « 14111 »
               activity,
               avg(TRY_CAST(note AS DOUBLE)) AS score         -- moyenne des sous-profils
        FROM long
        GROUP BY ALL
    """)
    codes, activities, invalid = con.execute(
        "SELECT count(DISTINCT noc21_code), count(DISTINCT activity), "
        "count(*) FILTER (WHERE score IS NULL) FROM oasis_activities").fetchone()
    if invalid:
        raise ValueError(f"oasis_activities : {invalid} notes illisibles")
    return codes, activities


def compute_families(con):
    """Lance families.sql, puis vérifie que chaque famille a un libellé."""
    con.execute((SQL_DIR / "families.sql").read_text(encoding="utf-8"))
    missing = [row[0] for row in con.execute(
        "SELECT family_code FROM task_families WHERE family_label IS NULL").fetchall()]
    if missing:
        raise ValueError(f"Familles sans libellé (à ajouter dans family_labels) : {missing}")
    unlabelled = con.execute(
        "SELECT count(*) FROM oasis_activities WHERE activity NOT IN "
        "(SELECT activity FROM activity_labels)").fetchone()[0]
    if unlabelled:
        raise ValueError("Des activités OaSIS n'ont pas de libellé français (activity_labels)")


def print_report(con):
    rows = con.execute("""
        SELECT family_label, n_occupations, n_postings_12m, round(100 * demand_share, 2),
               round(dynamic_ratio, 2), n_rising, n_falling, n_without_dynamic,
               concat_ws(', ', activity_1, activity_2, activity_3)
        FROM task_families ORDER BY family_code = 'autres', n_postings_12m DESC""").fetchall()
    print(f"{'famille':<66}{'métiers':>8}{'offres':>8}{'part %':>8}{'ratio':>7}{'↑':>4}{'↓':>4}{'—':>4}")
    for label, n, posts, share, ratio, up, down, none, acts in rows:
        print(f"{label:<66}{n:>8}{posts:>8,}{share:>8}{str(ratio):>7}{up:>4}{down:>4}{none:>4}")
        if acts:
            print(f"    tâches : {acts}")
    for label, names in con.execute("""
        SELECT t.family_label, string_agg(n.noc21_name, ' | ' ORDER BY n.noc21_name)
        FROM occupation_families AS f JOIN task_families AS t USING (family_code)
        JOIN noc_names AS n USING (noc21_code)
        GROUP BY ALL ORDER BY t.family_label""").fetchall():
        print(f"\n{label} : {names}")


def main():
    con = connect(DB_PATH)
    codes, activities = load_activities(con)
    print(f"OaSIS : {codes} codes × {activities} activités.\n")
    compute_families(con)
    print_report(con)


if __name__ == "__main__":
    main()
