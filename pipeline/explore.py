"""Exploration d'un fichier mensuel du Guichet-Emplois.

Usage : python pipeline/explore.py data/raw/<fichier>.csv
"""

import sys

import duckdb

# Colonnes dont on veut connaître la part de valeurs manquantes (« NA »)
NA_COLUMNS = ["NOC21 Code", "NAICS", "City", "Salary Minimum"]


def load_file(path):
    """Lit un fichier du Guichet-Emplois et renvoie une table DuckDB.

    Malgré l'extension .csv, ces fichiers sont des TSV (séparés par des
    tabulations) encodés en UTF-16. On lit toutes les colonnes comme du
    texte (all_varchar) pour ne rien transformer à ce stade.
    """
    return duckdb.sql(
        "SELECT * FROM read_csv(?, delim = '\t', encoding = 'utf-16', "
        "header = true, all_varchar = true)",
        params=[str(path)],
    )


def main():
    path = sys.argv[1]
    table = load_file(path)

    # 1. Taille du fichier : nombre de lignes et de colonnes
    row_count = table.count("*").fetchone()[0]
    columns = table.columns
    print(f"Lignes   : {row_count:,}".replace(",", " "))
    print(f"Colonnes : {len(columns)}")
    for number, name in enumerate(columns, start=1):
        print(f"  {number:2}. {name}")

    # 2. Quelques exemples (seulement des colonnes lisibles)
    print("\n5 exemples :")
    sample = table.select(
        '"Job Title", "NOC21 Code", "Province/Territory", "City", "Salary Minimum"'
    ).limit(5)
    sample.show()

    # 3. Part de valeurs « NA » pour les colonnes clés
    print("Part de valeurs « NA » :")
    for name in NA_COLUMNS:
        # Les guillemets doubles protègent les noms qui contiennent des espaces
        na_count = table.filter(f"\"{name}\" = 'NA'").count("*").fetchone()[0]
        share = 100 * na_count / row_count
        print(f"  {name:<15} {share:5.1f} %")


if __name__ == "__main__":
    main()
