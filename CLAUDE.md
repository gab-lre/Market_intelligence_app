# CLAUDE.md

Frontend de Market Intelligence. Le MVP Guichet-Emplois lit les résultats publiés dans Supabase (lecture seule) ; le reste de l'ancienne app (opportunités B2B, rapports, profil) utilise encore des données factices. Lis `NOTES.md` pour l'état du projet et ce qui reste à brancher.

## Stack

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Recharts, lucide-react.
Commandes : `npm run dev`, `npm run build`, `npm run lint`, `npm test` (tous les `src/**/*.test.mjs` : fonctions pures de `src/lib/data` et formats d'affichage, avec `node --test`, intégré à Node 24). Les trois dernières doivent passer sans erreur ni avertissement.
CI : `.github/workflows/ci.yml` lance `npm run lint -- --max-warnings=0`, `npm test`, `npm run build` et `pytest` à chaque PR vers `main`. Elle n'a aucun secret : n'y ajoute jamais `SUPABASE_DB_URL`. Si tu changes la version de Node ou de Python, change-la aussi dans ce fichier.

## Règle d'architecture

**Les pages et les composants ne lisent les données que via `src/lib/data` et ne déclenchent d'actions que via `src/lib/actions.ts`.**

- `src/lib/data/types.ts` : types de ce que l'UI affiche.
- `src/lib/data/mock.ts` et `mock-reports.ts` : données factices, organisées comme les futures tables.
- `src/lib/data/index.ts` : le seul point d'entrée. Il réexporte les fonctions du MVP et garde les fonctions factices de l'ancienne app (`getDashboardData`, `getOpportunities`, `getReport`…).
- MVP Guichet-Emplois (Supabase, tables `mi_`) : `occupations.ts` (`getOccupations`, `getOccupation`, `getMethodology`, `getPublication`), `types-occupations.ts`, `columns.ts` (les colonnes lues ; `pipeline/tests/test_app_columns.py` les compare à la migration), `supabase.ts` (un `fetch` vers l'API REST, cache d'1 heure) et `transform.ts` (fonctions pures, testées dans `transform.test.mjs`).
- Variables de `.env.local`, lues seulement par le serveur : `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` (la clé `sb_publishable_`, lecture seule grâce à la RLS ; **jamais** la clé `sb_secret_`).
- `src/lib/flags.ts` : `isMvpMode` (`NEXT_PUBLIC_MVP_MODE=1`) masque Rapports, Mes Documents, Mon Profil, Aide, Opportunités et les fenêtres de collecte et de rapport, sans les supprimer, et affiche « Métiers » (`/occupations`, qui lit Supabase). Sans la variable (comme dans la CI), c'est l'ancienne app, et `/occupations` répond 404.
- En-tête de page commun : `src/components/PageHeader.tsx` (toute nouvelle page du MVP l'utilise ; `actions` pour des badges ou un bouton à droite, comme sur la fiche). Titre de carte commun : `src/components/CardTitle.tsx` (16 px gras, sous-titre gris 12 px facultatif). Règle de mise en page des pages du MVP : cartes `rounded-[24px] p-6`, `gap-2` (8 px) entre les cartes, comme entre la barre de gauche ou du haut et le contenu, aucune marge en bas de page (la page s'arrête à 24 px du bas, comme les pages fixes), la page entière défile (pas de cadre défilant intérieur).
- Pages du MVP : `src/app/occupations/` (liste) et `src/app/occupations/[code]/` (fiche), avec leurs sous-composants dans `src/components/occupations/` ; formats d'affichage dans `display.ts`. Les notes de lecture des cas documentés sont dans `src/lib/data/notes.ts`. Méthode : `src/app/methodology/` et `src/components/methodology/`. Sources : en mode MVP, `src/app/sources/page.tsx` affiche `src/components/sources/MvpSources.tsx` (l'ancienne page reste en dessous, inchangée). Familles : `src/app/families/` et `src/components/families/`. Tableau de bord : de même que Sources, `src/app/page.tsx` affiche `src/components/overview/MvpDashboard.tsx` (données : `getOverview()` dans `src/lib/data/overview.ts`, phrases des familles : `src/lib/data/families-text.ts`) ; l'ancien est aussi marqué par le tag Git `tableau-de-bord-v0`. Depuis la V2, sa colonne de droite (`MvpSidebar.tsx`) montre le top 10 des opportunités (`topOpportunities` dans `transform.ts`, testée ; `getOverview().opportunities`) à la place des 4 liens.
- Rapport « Où sont les opportunités d'automatisation » (mode MVP, V2 ; l'ancien rapport « insights » est rangé sous le tag Git `rapport-v1`) : `src/app/rapport/` et `src/components/report/` (`ReportCase`, `ReportPrintButton`) ; texte et vérifications des affirmations dans `src/lib/data/opportunities-report.ts` (`buildOpportunitiesReport`, `checkOpportunityClaims`), édition figée dans `src/lib/data/report-edition.json` (écrite par `pipeline/report.py`), lue avec les tâches OaSIS par `getOpportunitiesReport()` (`src/lib/data/report.ts`). Impression : variantes `print:` seulement. Un fichier de `src/lib/data` testé par `node --test` importe un autre `.ts` avec son extension (`allowImportingTsExtensions`).
- En-tête et menu du MVP : `src/components/MvpHeader.tsx` (rendu par `TopHeader` en mode MVP) : la recherche d'un métier (Entrée ouvre `/occupations?q=…` ; filtre `filterOccupations` et adresse `occupationsUrl` dans `transform.ts`, testés ; le tri garde `q`), le badge « MVP · version de démonstration » et le bouton « Guide ? ». Le menu (`Navigation.tsx`) masque une rubrique sans lien visible et, en mode MVP, remplace Déconnexion par l'auteur et ses liens (`src/lib/author.ts` ; un lien à `null` n'est pas affiché). L'en-tête et le menu de l'app SaaS (profil, Today/Week/Month, notifications, Déconnexion) restent sans le flag et sont marqués par le tag Git `saas-v1`. Pour construire l'app SaaS en local, il faut `NEXT_PUBLIC_MVP_MODE=0` : retirer la variable du terminal ne suffit pas, car `.env.local` la remet.
- Fiche opportunité (V2) : `src/lib/data/opportunity.ts` (testé dans `opportunity.test.mjs`) rédige les 4 réponses d'un métier classé (pourquoi ce signal, où, quelles tâches, qu'en faire) à partir de ses scores, de ses secteurs et de ses tâches OaSIS (`oasis-duties.json`). `TASK_RULES` donne un type à chaque tâche par mots-clés (la 1re règle qui correspond l'emporte ; une tâche qui commence par un verbe de jugement n'a pas de type) et une piste à chaque type. Une piste n'est jamais une recommandation. Les métiers écartés du top 10 et des cas du rapport sont dans `EXCLUDED_OPPORTUNITIES` (`notes.ts`), chacun avec sa note. La fiche métier l'affiche en tête (`src/components/occupations/OpportunityCard.tsx`) : `getOccupation()` renvoie `opportunity` (null pour un métier non classé ou hors de la vitrine) et `family_label`. Le rapport « Où sont les opportunités d'automatisation » est rédigé par `src/lib/data/opportunities-report.ts` (testé dans `opportunities-report.test.mjs`) à partir de l'édition et des tâches : ses affirmations sont vérifiées par `checkOpportunityClaims`, et ses cas reprennent la piste de la fiche.
- Grille de lecture (mode MVP), « Du signal à l'action en 3 étapes » depuis la V2 : `src/components/ReadingGuide.tsx` (bouton « Guide ? » de `MvpHeader` et sa fenêtre, ouverte à la 1ʳᵉ visite, clé `mi-guide-vu` en `localStorage`) ; ses chiffres viennent de `getGuideFacts()`, chargée par `src/app/layout.tsx`. La règle tâche → piste est montrée sur la page Méthode (section « De la tâche à la piste », `TaskRulesTable` lit `TASK_RULES` : elle suit toujours la règle).
- `src/lib/actions.ts` : actions factices (≈ 800 ms d'attente, faux résultat, aucun appel réseau).

Interdits dans `src/app` et `src/components` : `fetch`, client Supabase, import direct de `mock.ts`, calculs de KPI (ils se font dans `src/lib/data`).

## Conventions

- Le rendu visuel est la référence : ne pas modifier le texte affiché ni les classes Tailwind sans accord explicite.
- JSX : un texte qui contient une entité (`&apos;`) perd l'espace qui le sépare d'une balise ou d'une expression précédente (« <b>associée</b>à »). Écrire l'espace avec `{' '}`, puis vérifier le HTML rendu.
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
- Indice d'automatisabilité : `python pipeline/reference.py` (télécharge OaSIS dans `data/reference/` : les activités et le contexte de travail en anglais, les fonctions principales en français), puis `python pipeline/automation.py` (tables `noc_names` et `occupations`, rapport de couverture et de robustesse).
- Scores : `python pipeline/scores.py` (après les 2 précédents) : les 4 scores, le score général (table `occupation_scores`, versions `unique` et `all`), la robustesse et la comparaison avec le groupe témoin. Tout le calcul est en SQL dans `pipeline/sql/` ; le rapport est dans `scores_report.sql`.
- Familles de tâches : `python pipeline/families.py` (après `reference.py` et `scores.py`) : la famille de chaque métier de la vitrine (sous-grande catégorie CNP, « Autres » sous 3 métiers) et ses 3 activités OaSIS caractéristiques, dans `pipeline/sql/families.sql`. Une nouvelle famille sans libellé arrête le script : ajouter son libellé dans `family_labels`.
- Rapport : `python pipeline/report.py --edition AAAA-MM` (après `scores.py` et `families.py`) écrit l'édition figée du rapport dans `src/lib/data/report-edition.json` (commitée, agrégats seulement ; SQL dans `pipeline/sql/report_edition.sql`). Elle ne garde que ce que le rapport lit : la tendance des 2 groupes (par année, la pente depuis 2025-11, les 2 flux et leurs mois comparés), les métiers de la vitrine (famille, score général, 4 sous-scores, offres directes, 3 premiers secteurs) et le libellé des familles. Relancer sur les mêmes données donne le même fichier.
- Tâches des métiers (V2) : `python pipeline/duties.py` (après `reference.py` et `scores.py`) écrit `src/lib/data/oasis-duties.json` (commité) : toutes les fonctions principales OaSIS (en français) des métiers de la vitrine, sous-profils réunis, sans doublon, dans l'ordre d'OaSIS. Un métier de la vitrine sans tâche arrête le script. Le choix des tâches répétitives se fait dans l'app.
- Publication : `python pipeline/publish.py --dry-run` (les tables en CSV dans `data/publish/`, sans connexion), puis `python pipeline/publish.py` (après `scores.py` et `families.py`) : remplace tout le contenu des 16 tables `mi_` de Supabase dans une transaction. Le schéma en ligne est dans `supabase/migrations/` (seule source de vérité : `0001_publication.sql`, `0002_provinces_secteurs.sql`, puis `0003_familles.sql`, à coller dans l'éditeur SQL de Supabase). On ne modifie jamais une migration déjà en ligne : tout changement de schéma est un nouveau fichier numéroté, et une PR qui en ajoute un est 🔴 ; les vues à publier dans `pipeline/sql/publish.sql` ont les mêmes colonnes (testé).
- **`SUPABASE_DB_URL`** (la chaîne de connexion avec le mot de passe de la base) est une variable d'environnement que Gabriel définit dans son terminal. Jamais dans un fichier commité, jamais affichée, jamais demandée : le script n'affiche que l'hôte.
- Les fichiers du Guichet-Emplois sont des **TSV en UTF-16** : `read_csv(f, delim='\t', encoding='utf-16', all_varchar=true)`. On charge seulement l'anglais. Exception : juin à septembre 2024 (CSV en UTF-8 ou Windows-1252, voir `docs/projet.md`).
- `data/` et `*.duckdb` ne sont jamais commités.
- Recharger un mois remplace ce mois en entier : aucun mois ni aucune offre n'est compté deux fois.

## Façon de travailler avec Gabriel (MVP Guichet-Emplois)

Gabriel ne code pas, mais il doit pouvoir expliquer chaque étape en entrevue. Il est débutant en Python, avec de bonnes bases en SQL et en statistiques (HEC). Quand il écrit « Réalise l'étape N » :

1. Lis docs/projet.md (le but, les décisions, la liste des étapes) et NOTES.md.
2. Git : git switch main, git pull, supprime les branches locales déjà fusionnées, puis crée une branche au nom de l'étape. Si des changements ne sont pas commités, arrête-toi et demande.
3. Présente le plan de l'étape en sous-étapes courtes, avec les décisions à prendre et ta recommandation pour chacune. Pour une étape 🔴, n'écris aucun code avant son accord.
4. Avant chaque sous-étape, explique en 2 ou 3 phrases simples CE QUE tu fais et POURQUOI. Définis chaque terme technique la première fois, et explique chaque requête ou calcul important en 2 phrases.
5. Quand une action ou une décision lui revient, écris-la sous « 👉 À toi », avec ta recommandation, et ATTENDS sa réponse.
6. Signale tout résultat surprenant, et explique d'où il vient. On ne retouche jamais les données à la main : on documente les cas dans docs/projet.md.
7. Aucune nouvelle bibliothèque sans son accord. Ne pousse jamais et ne fusionne jamais.
8. Avant le commit : tests ajoutés et pytest qui passe, npm run lint et npm run build qui passent, rien de data/ ni de secret dans git status, docs/projet.md, CLAUDE.md et NOTES.md à jour, l'étape cochée. Si la PR dépasse 400 lignes, donne le détail par fichier.
9. Commit en français. Donne-lui la commande git push, le lien pour créer la PR et une description prête à coller.
10. Termine par un récap court : ce qui a été fait (3 puces), les fichiers, la preuve que ça marche, 1 concept expliqué simplement, et les 3 phrases qu'il peut dire en entrevue.
