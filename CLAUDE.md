# CLAUDE.md

Frontend seul de Market Intelligence, une app qui repère des opportunités B2B. Pas de backend : les données sont factices. Lis `NOTES.md` pour l'état du projet et ce qui reste à brancher.

## Stack

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Recharts, lucide-react.
Commandes : `npm run dev`, `npm run build`, `npm run lint`. Les deux dernières doivent passer sans erreur ni avertissement.

## Règle d'architecture

**Les pages et les composants ne lisent les données que via `src/lib/data` et ne déclenchent d'actions que via `src/lib/actions.ts`.**

- `src/lib/data/types.ts` : types de ce que l'UI affiche.
- `src/lib/data/mock.ts` et `mock-reports.ts` : données factices, organisées comme les futures tables.
- `src/lib/data/index.ts` : fonctions async de lecture (`getDashboardData`, `getOpportunities`, `getReport`…). C'est le seul fichier à réécrire pour brancher Supabase.
- `src/lib/actions.ts` : actions factices (≈ 800 ms d'attente, faux résultat, aucun appel réseau).

Interdits dans `src/app` et `src/components` : `fetch`, client Supabase, import direct de `mock.ts`, calculs de KPI (ils se font dans `src/lib/data`).

## Conventions

- Le rendu visuel est la référence : ne pas modifier le texte affiché ni les classes Tailwind sans accord explicite.
- Code et commentaires en français ; noms de variables et de fonctions en anglais.
- Pas de nouvelle dépendance sans accord.
- Les libellés et couleurs d'affichage partagés (départements, marchés, scores) sont dans `src/components/opportunities/display.ts`.
- Fichiers courts : au-delà de ~300 lignes, découper en sous-composants.
- Ne jamais lire, afficher ni commiter `.env*`.
- Commits en français, un par étape. Ne jamais pousser ni merger.

## Projet en cours : MVP Guichet-Emplois

Avant toute tâche sur `pipeline/` ou sur les données, lis `docs/projet.md` (but, architecture, données, scores, étapes). Ne le lis pas pour une tâche purement visuelle.

## Pipeline (Python)

- Python + DuckDB dans `pipeline/`, tests avec `pytest`. Aucune autre bibliothèque sans accord.
- Commandes : `source .venv/bin/activate`, `pytest pipeline`.
- Collecte : `python pipeline/download.py --limit 2` (les 2 mois les plus récents ; sans option, tous les mois manquants). Les fichiers arrivent dans `data/raw/AAAA-MM.csv`, avec un journal `data/raw/manifest.csv`.
- Chargement : `python pipeline/load.py --limit 3` (les 3 mois les plus récents ; `--month 2024-07` pour un mois ; sans option, tous les mois) dans `data/market.duckdb`. Pour changer le schéma, supprimer `data/market.duckdb` et relancer.
- Indice d'automatisabilité : `python pipeline/reference.py` (télécharge OaSIS dans `data/reference/`), puis `python pipeline/automation.py` (tables `noc_names` et `occupations`, rapport de couverture et de robustesse).
- Scores : `python pipeline/scores.py` (après les 2 précédents) : les 4 scores, le score général (table `occupation_scores`, versions `unique` et `all`), la robustesse et la comparaison avec le groupe témoin. Tout le calcul est en SQL dans `pipeline/sql/` ; le rapport est dans `scores_report.sql`.
- Les fichiers du Guichet-Emplois sont des **TSV en UTF-16** : `read_csv(f, delim='\t', encoding='utf-16', all_varchar=true)`. On charge seulement l'anglais. Exception : juin à septembre 2024 (CSV en UTF-8 ou Windows-1252, voir `docs/projet.md`).
- `data/` et `*.duckdb` ne sont jamais commités.
- Recharger un mois remplace ce mois en entier : aucun mois ni aucune offre n'est compté deux fois.
