"""L'app lit les bonnes colonnes : src/lib/data/columns.ts contre la migration Supabase (sans réseau)."""

import re

from load import ROOT
from test_publish import migration_columns

COLUMNS_TS = ROOT / "src" / "lib" / "data" / "columns.ts"


def app_columns():
    """Lit columns.ts : chaque « mi_xxx: [ 'col', ... ] » donne une table et ses colonnes."""
    text = COLUMNS_TS.read_text(encoding="utf-8")
    blocks = re.findall(r"(mi_\w+): \[(.*?)\]", text, re.S)
    return {table: re.findall(r"'(\w+)'", body) for table, body in blocks}


def test_app_reads_all_12_tables():
    assert sorted(app_columns()) == sorted(migration_columns())


def test_every_column_read_by_the_app_exists_in_the_migration():
    expected = migration_columns()
    for table, columns in app_columns().items():
        assert columns, table  # le format attendu a bien été lu
        missing = set(columns) - set(expected[table])
        assert not missing, f"{table} : colonnes absentes de la migration {sorted(missing)}"
