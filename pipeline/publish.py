"""Publie les résultats du pipeline dans Supabase (étape 6).

Usage :
    python pipeline/publish.py --dry-run   # écrit les tables en CSV dans data/publish/, sans connexion
    python pipeline/publish.py             # remplace le contenu des 16 tables mi_ dans Supabase

(après python pipeline/scores.py, puis python pipeline/families.py)

Seuls les agrégats partent en ligne (vues de pipeline/sql/publish.sql) : les offres
restent dans data/market.duckdb. La chaîne de connexion est lue dans la variable
d'environnement SUPABASE_DB_URL ; elle n'est jamais écrite dans un fichier ni affichée.
Toute la publication se fait dans UNE transaction : soit tout est publié, soit rien ne change.
"""

import argparse
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

import duckdb

from load import DB_PATH, ROOT, SQL_DIR, connect

PUBLISH_SQL = SQL_DIR / "publish.sql"
OUT_DIR = ROOT / "data" / "publish"
ENV_VAR = "SUPABASE_DB_URL"
REMOTE = "supabase"  # nom de la base Supabase une fois attachée à DuckDB

# Ordre d'insertion : une table avant celles qui y font référence (clé étrangère) :
# mi_occupations avant les 6 tables par métier, mi_task_families avant
# mi_occupation_families. La suppression se fait dans l'ordre inverse.
TABLES = [
    "mi_occupations", "mi_task_families", "mi_occupation_families", "mi_occupation_scores",
    "mi_occupation_monthly", "mi_occupation_titles", "mi_occupation_provinces", "mi_occupation_sectors", "mi_group_shares_yearly",
    "mi_group_shares_monthly", "mi_score_weights", "mi_score_robustness", "mi_dose_effect",
    "mi_score_periods", "mi_load_runs", "mi_publication",
]

MISSING_URL_MESSAGE = f"""La variable d'environnement {ENV_VAR} n'est pas définie : rien n'a été publié.

Pour la définir, dans ce terminal seulement (elle disparaît à sa fermeture) :
  1. Supabase → ton projet → bouton « Connect » → onglet « Connection string »,
     choisis « Session pooler » et copie l'URI (postgresql://...).
  2. Tape cette commande (read -s lit sans afficher ni garder dans l'historique) :
       read -s "{ENV_VAR}?URI Supabase : " && export {ENV_VAR}
     colle l'URI, avec le mot de passe de la base à la place de [YOUR-PASSWORD], puis Entrée.
  3. Relance : python pipeline/publish.py
Ne l'écris jamais dans un fichier du projet."""


def build_views(con):
    """Crée les vues temporaires publish_mi_… dans DuckDB."""
    con.execute(PUBLISH_SQL.read_text(encoding="utf-8"))


def local_counts(con):
    """Nombre de lignes de chaque table à publier, calculé dans DuckDB."""
    return {t: con.execute(f"SELECT count(*) FROM publish_{t}").fetchone()[0] for t in TABLES}


def dry_run(con, out_dir=OUT_DIR):
    """Écrit chaque table en CSV et affiche lignes et tailles. Aucune connexion."""
    out_dir.mkdir(parents=True, exist_ok=True)
    total_rows = total_bytes = 0
    print(f"{'table':<26}{'lignes':>10}{'taille':>12}")
    for table in TABLES:
        path = out_dir / f"{table}.csv"
        con.execute(f"COPY (SELECT * FROM publish_{table}) TO '{path}' (HEADER)")
        rows = con.execute(f"SELECT count(*) FROM publish_{table}").fetchone()[0]
        size = path.stat().st_size
        total_rows, total_bytes = total_rows + rows, total_bytes + size
        print(f"{table:<26}{rows:>10,}{size / 1024:>9,.0f} Ko")
    print(f"{'TOTAL':<26}{total_rows:>10,}{total_bytes / 1024 / 1024:>9,.1f} Mo")
    print(f"\nFichiers écrits dans {out_dir} (aucune connexion à Supabase).")


def host_of(url):
    """L'hôte seul (jamais l'utilisateur ni le mot de passe), pour les messages."""
    try:
        return urlsplit(url).hostname or "(hôte illisible)"
    except ValueError:
        return "(hôte illisible)"


def scrub(text, url):
    """Retire la chaîne de connexion et le mot de passe d'un message d'erreur."""
    secrets = [url]
    try:
        if urlsplit(url).password:
            secrets.append(urlsplit(url).password)
    except ValueError:
        pass
    for secret in secrets:
        text = text.replace(secret, "***")
    return text


def attach_supabase(con, url):
    """Attache Supabase à DuckDB avec l'extension postgres (installée une seule fois)."""
    con.execute("INSTALL postgres")
    con.execute("LOAD postgres")
    escaped = url.replace("'", "''")  # une apostrophe dans le mot de passe ne casse pas le SQL
    con.execute(f"ATTACH '{escaped}' AS {REMOTE} (TYPE postgres)")


def remote_counts(con):
    """Nombre de lignes de chaque table en ligne."""
    return {t: con.execute(f"SELECT count(*) FROM {REMOTE}.{t}").fetchone()[0] for t in TABLES}


def publish_online(con, url):
    """Remplace tout le contenu des tables mi_ dans UNE transaction, puis vérifie les comptes."""
    host = host_of(url)
    print(f"Connexion à {host}…")
    try:
        attach_supabase(con, url)
    except duckdb.Error as error:
        # « from None » : la trace Python, qui pourrait contenir l'URL, n'est pas affichée.
        raise SystemExit(f"Connexion impossible à {host} : {scrub(str(error), url)}") from None

    expected = local_counts(con)
    con.execute("BEGIN TRANSACTION")
    try:
        for table in reversed(TABLES):  # les tables qui font référence à mi_occupations d'abord
            con.execute(f"DELETE FROM {REMOTE}.{table}")
        for table in TABLES:
            # Même ordre de colonnes des deux côtés (vérifié par les tests)
            con.execute(f"INSERT INTO {REMOTE}.{table} SELECT * FROM publish_{table}")
        online = remote_counts(con)  # relu dans la transaction, avant de la valider
        different = [t for t in TABLES if online[t] != expected[t]]
        if different:
            raise RuntimeError("comptes différents : " + ", ".join(
                f"{t} (local {expected[t]}, en ligne {online[t]})" for t in different))
        con.execute("COMMIT")
    except (duckdb.Error, RuntimeError) as error:
        con.execute("ROLLBACK")
        raise SystemExit(f"Publication annulée (ROLLBACK), rien n'a changé en ligne : "
                         f"{scrub(str(error), url)}") from None

    print(f"\n{'table':<26}{'local':>10}{'en ligne':>10}")
    for table in TABLES:
        print(f"{table:<26}{expected[table]:>10,}{online[table]:>10,}")
    print(f"{'TOTAL':<26}{sum(expected.values()):>10,}{sum(online.values()):>10,}")
    print(f"\nPublication validée sur {host} : les comptes en ligne sont égaux aux comptes locaux.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Publie les agrégats dans Supabase.")
    parser.add_argument("--dry-run", action="store_true",
                        help="écrit les tables en CSV dans data/publish/, sans connexion")
    args = parser.parse_args(argv)

    url = os.environ.get(ENV_VAR, "").strip()
    if not args.dry_run and not url:
        print(MISSING_URL_MESSAGE)
        sys.exit(1)

    con = connect(DB_PATH)
    build_views(con)
    if args.dry_run:
        dry_run(con)
    else:
        publish_online(con, url)


if __name__ == "__main__":
    main()
