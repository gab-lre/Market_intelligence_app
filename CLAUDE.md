# CLAUDE.md

Frontend de Market Intelligence. Le MVP Guichet-Emplois lit les résultats publiés dans Supabase (lecture seule) ; le reste de l'ancienne app (opportunités B2B, rapports, profil) utilise encore des données factices. Pour savoir où on en est, lis d'abord `docs/reprise.md` (court) ; voir « Sobriété » plus bas.

## Stack

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Recharts, lucide-react.
Commandes : `npm run dev`, `npm run build`, `npm run lint`, `npm test` (tous les `src/**/*.test.mjs` : fonctions pures de `src/lib/data` et formats d'affichage, avec `node --test`, intégré à Node 24), `npm run fiches -- a-faire` / `verifier` (les fiches métier IA, voir « Fiches métier IA »). `build`, `lint` et `test` doivent passer sans erreur ni avertissement.
CI : `.github/workflows/ci.yml` lance `npm run lint -- --max-warnings=0`, `npm test`, `npm run build` et `pytest` à chaque PR vers `main`. Elle n'a aucun secret : n'y ajoute jamais `SUPABASE_DB_URL`. `.github/workflows/supabase-keepalive.yml` fait chaque lundi une lecture d'une ligne avec la clé publishable (GitHub Secrets `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`) pour que le plan gratuit ne mette pas la base en pause. Si tu changes la version de Node ou de Python, change-la aussi dans ce fichier.

## Règle d'architecture

**Les pages et les composants ne lisent les données que via `src/lib/data` et ne déclenchent d'actions que via `src/lib/actions.ts`.**

- `src/lib/data/types.ts` : types de ce que l'UI affiche.
- `src/lib/data/mock.ts` et `mock-reports.ts` : données factices, organisées comme les futures tables.
- `src/lib/data/index.ts` : le seul point d'entrée. Il réexporte les fonctions du MVP et garde les fonctions factices de l'ancienne app (`getDashboardData`, `getOpportunities`, `getReport`…).
- MVP Guichet-Emplois (Supabase, tables `mi_`) : `occupations.ts` (`getOccupations`, `getOccupation`, `getMethodology`, `getPublication`), `types-occupations.ts`, `columns.ts` (les colonnes lues ; `pipeline/tests/test_app_columns.py` les compare à la migration), `supabase.ts` (un `fetch` vers l'API REST, cache d'1 heure) et `transform.ts` (fonctions pures, testées dans `transform.test.mjs`).
- Variables de `.env.local`, lues seulement par le serveur : `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` (la clé `sb_publishable_`, lecture seule grâce à la RLS ; **jamais** la clé `sb_secret_`).
- `src/lib/flags.ts` : `isMvpMode` (`NEXT_PUBLIC_MVP_MODE=1`) masque Rapports, Mes Documents, Mon Profil, Aide, Opportunités et les fenêtres de collecte et de rapport, sans les supprimer, et affiche « Tâches » et « Métiers » (`/taches` et `/occupations`, qui lisent Supabase). Sans la variable (comme dans la CI), c'est l'ancienne app, et ces 2 pages répondent 404.
- En-tête de page commun : `src/components/PageHeader.tsx` (toute nouvelle page du MVP l'utilise ; `actions` pour des badges ou un bouton à droite, comme sur la fiche). Titre de carte commun : `src/components/CardTitle.tsx` (16 px gras, sous-titre gris 12 px facultatif). Règle de mise en page des pages du MVP : cartes `rounded-2xl p-6` (16 px) avec une bordure `border-[#E6E9EC]` et sans ombre, aucune carte dans une carte (filets à la place), `gap-2` (8 px) entre les cartes, comme entre la barre de gauche ou du haut et le contenu, aucune marge en bas de page (la page s'arrête à 24 px du bas, comme les pages fixes), la page entière défile (pas de cadre défilant intérieur). Responsive : sous 1024 px (`lg`), le menu de gauche laisse place à la barre du haut et à `MobileMenu.tsx` (plein écran, mêmes liens via `NavSections`) ; les grilles passent sur 1 colonne (`sm`/`md`), les tableaux larges masquent leurs colonnes secondaires (`hidden sm:table-cell`) ou défilent de côté. Le rapport bascule à `sm` (640 px) : l'impression A4 (≈ 700 px) garde la mise en page de l'ordinateur. Tableau de bord fixe sur ordinateur : sur un écran peu haut, il se resserre (variantes `short`, `shorter` et `narrow-short` de `globals.css` ; une variante = une seule ligne `@media`, Turbopack refuse la forme en bloc), et défile seulement sous ~775 px de haut. Vérifier à 390 et 1440 px, et à 1470×802 et 1280×720 pour le tableau de bord.
- Pages du MVP (détail de chacune : `docs/carte-du-code.md`) : liste des métiers `src/app/occupations/` et fiche `occupations/[code]/` (composants dans `src/components/occupations/`, formats dans `display.ts`) ; Tâches `src/app/taches/` (index des fiches) ; rapport `src/app/rapport/` (affirmations vérifiées dans `tasks-report.ts` : une affirmation fausse empêche la page de se construire) ; tableau de bord `src/components/overview/MvpDashboard.tsx` (un bloc par question, données `getOverview` et `dashboard.ts`) ; Méthode, Sources ; en-tête, menu et guide (`MvpHeader.tsx`, `Navigation.tsx`, `ReadingGuide.tsx`). La page Familles est devenue un filtre de la liste (`?famille=`).
- Fiches métier IA : `src/lib/data/occupation-profiles.json`, rédigées dans une session Claude Code d'après `docs/ia/consigne-fiches.md` (aucun appel d'API) ; `npm run fiches -- a-faire | ajouter <fichier> | verifier`. On ne retouche jamais une fiche à la main : une fiche refusée est supprimée puis rédigée de nouveau.
- Un fichier de `src/lib/data` testé par `node --test` importe un autre `.ts` avec son extension (`allowImportingTsExtensions`). Tags Git des versions retirées : `tableau-de-bord-v0`, `rapport-v1`, `saas-v1`, `propositions-v1`. Pour construire l'app SaaS en local : `NEXT_PUBLIC_MVP_MODE=0`.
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
- Ordre des scripts : `download.py` → `load.py` → `reference.py` → `automation.py` → `scores.py` → `families.py` → `duties.py` / `report.py --edition AAAA-MM` → `publish.py --dry-run` puis `publish.py`. Détail de chacun : `docs/carte-du-code.md`. Le calcul est en SQL dans `pipeline/sql/`.
- Schéma en ligne : `supabase/migrations/` (seule source de vérité). On ne modifie jamais une migration déjà en ligne : tout changement est un nouveau fichier numéroté, et une PR qui en ajoute un est 🔴.
- **`SUPABASE_DB_URL`** (la chaîne de connexion avec le mot de passe de la base) est une variable d'environnement que Gabriel définit dans son terminal. Jamais dans un fichier commité, jamais affichée, jamais demandée : le script n'affiche que l'hôte.
- Les fichiers du Guichet-Emplois sont des **TSV en UTF-16** : `read_csv(f, delim='\t', encoding='utf-16', all_varchar=true)`. On charge seulement l'anglais. Exception : juin à septembre 2024 (CSV en UTF-8 ou Windows-1252, voir `docs/projet.md`).
- `data/` et `*.duckdb` ne sont jamais commités.
- Recharger un mois remplace ce mois en entier : aucun mois ni aucune offre n'est compté deux fois.

## Façon de travailler avec Gabriel (MVP Guichet-Emplois)

Gabriel ne code pas, mais il doit pouvoir expliquer chaque étape en entrevue. Il est débutant en Python, avec de bonnes bases en SQL et en statistiques (HEC). Quand il écrit « Réalise l'étape N » :

1. Lis `docs/reprise.md`, puis seulement les sections utiles de docs/projet.md et de NOTES.md (trouvées avec grep, jamais lues en entier : docs/projet.md fait ~100 Ko).
2. Git : git switch main, git pull, supprime les branches locales déjà fusionnées, puis crée une branche au nom de l'étape. Si des changements ne sont pas commités, arrête-toi et demande.
3. Présente le plan de l'étape en sous-étapes courtes, avec les décisions à prendre et ta recommandation pour chacune. Pour une étape 🔴, n'écris aucun code avant son accord.
4. Avant chaque sous-étape, explique en 2 ou 3 phrases simples CE QUE tu fais et POURQUOI. Définis chaque terme technique la première fois, et explique chaque requête ou calcul important en 2 phrases.
5. Quand une action ou une décision lui revient, écris-la sous « 👉 À toi », avec ta recommandation, et ATTENDS sa réponse.
6. Signale tout résultat surprenant, et explique d'où il vient. On ne retouche jamais les données à la main : on documente les cas dans docs/projet.md.
7. Aucune nouvelle bibliothèque sans son accord. Ne pousse jamais et ne fusionne jamais.
8. Avant le commit : tests ajoutés et pytest qui passe, npm run lint et npm run build qui passent, rien de data/ ni de secret dans git status, docs/projet.md, CLAUDE.md et NOTES.md à jour, l'étape cochée. Si la PR dépasse 400 lignes, donne le détail par fichier.
9. Commit en français. Donne-lui la commande git push, le lien pour créer la PR et une description prête à coller.
10. Termine par un récap court : ce qui a été fait (3 puces), les fichiers, la preuve que ça marche, 1 concept expliqué simplement, et les 3 phrases qu'il peut dire en entrevue.

## Sobriété (la qualité passe d'abord)

Gabriel veut le meilleur rendu possible, avec le moins de tokens possible. Chaque règle ci-dessous cède dès qu'elle dégraderait la qualité : dans le doute, la qualité gagne.

- **Superpowers, quand il apporte une qualité nettement meilleure** : nouvelle fonctionnalité ou refonte sur plusieurs fichiers, décision de conception à prendre avec Gabriel, bug dont la cause est inconnue, relecture finale d'une branche avant sa PR. Sinon (retouche de texte ou de style, petite correction, doc, git), travailler directement, sans brainstorming, plan écrit ni sous-agent. Le TDD reste la règle pour toute fonction de `src/lib/data` et du pipeline. Au plus un relecteur en sous-agent par branche, jamais un par tâche.
- **Reprise après un `/clear`** : `docs/reprise.md` dit où on en est (branches, étape en cours, prochaine action, décisions ouvertes, fichiers clés). Le lire en premier, puis seulement les fichiers qu'il cite et ceux que la tâche touche. Pas d'exploration large du dépôt. Les sections de docs/projet.md et de NOTES.md se trouvent avec grep.
- **Tenir `docs/reprise.md` à jour** (40 lignes au plus) : à la fin de chaque étape ou sous-étape commitée, et quand Gabriel annonce qu'il va effacer la session. On y remplace l'état, on n'y empile pas d'historique : l'historique est dans NOTES.md et docs/projet.md.
- **Pas de tokens inutiles** :
  - réponses courtes, sans répéter ce qui a déjà été dit ;
  - modifications par petites éditions, sans réécrire un fichier entier ni relire un fichier qu'on vient d'écrire ;
  - lire un extrait (grep, plage de lignes) plutôt qu'un gros fichier entier ;
  - sorties longues (build, tests) dans un fichier du scratchpad, dont on ne lit que la fin ou les erreurs ;
  - pas de code ni de commentaire superflu, pas de fonctionnalité non demandée ;
  - le récap de fin d'étape (point 10) reste court.
