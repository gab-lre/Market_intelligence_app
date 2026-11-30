"""Les 4 scores, le score général et la comparaison avec le groupe témoin (étape 5).

Usage : python pipeline/scores.py
(après python pipeline/load.py et python pipeline/automation.py)

Lance les fichiers SQL dans l'ordre (tout le calcul est en SQL), puis affiche
le rapport. Tables créées : score_weights, score_periods, occupation_metrics,
overall_scores, occupation_scores, score_robustness, control_group_shares, dose_effect.
"""

from load import DB_PATH, SQL_DIR, connect

SQL_FILES = ["score_weights.sql", "scores.sql", "robustness.sql", "control_group.sql"]
REPORT_FILE = SQL_DIR / "scores_report.sql"
MIN_SPEARMAN = 0.8  # en dessous, le classement dépend trop du choix testé


def compute_scores(con):
    """Exécute les fichiers SQL du calcul, dans l'ordre."""
    for name in SQL_FILES:
        con.execute((SQL_DIR / name).read_text(encoding="utf-8"))


def report_queries(path=REPORT_FILE):
    """Découpe le fichier du rapport en paires (titre, requête) sur « -- ## »."""
    sections = path.read_text(encoding="utf-8").split("\n-- ## ")[1:]
    return [tuple(section.split("\n", 1)) for section in sections]


def print_warnings(con):
    """Signale les corrélations de robustesse sous 0,8."""
    low = con.execute(
        "SELECT comparison, scope, spearman FROM score_robustness WHERE spearman < ?",
        [MIN_SPEARMAN],
    ).fetchall()
    for comparison, scope, value in low:
        print(f"⚠️ {comparison} ({scope}) : Spearman {value:.3f} < {MIN_SPEARMAN}")
    if not low:
        print(f"Toutes les corrélations de robustesse sont ≥ {MIN_SPEARMAN}.")


def print_dose_sentences(con):
    """Traduit la pente de l'effet de dose en une phrase (offres uniques)."""
    rows = con.execute(
        "SELECT sample_name, change_per_10_points, r2, t_stat FROM dose_effect "
        "WHERE version = 'unique' ORDER BY sample_name DESC"
    ).fetchall()
    for sample, change, r2, t_stat in rows:
        print(f"{sample} : quand le centile augmente de 10 points, le ratio de Dynamique "
              f"est associé à une variation de {change:+.2f} % "
              f"(R² = {100 * r2:.1f} %, t = {t_stat:.2f}).")


def main():
    con = connect(DB_PATH)
    compute_scores(con)
    for title, sql in report_queries():
        print(f"\n{title}")
        con.sql(sql).show(max_rows=60, max_width=250)
    print()
    print_warnings(con)
    print_dose_sentences(con)


if __name__ == "__main__":
    main()
