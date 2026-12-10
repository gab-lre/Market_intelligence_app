# Notes du projet

## Ce qui a été fait (novembre 2026)

L'ancienne app mélangeait le frontend et un backend désordonné (Supabase, OpenAI, Gemini, Apify, scrapers, routes API). Seul le frontend a été gardé, avec un rendu visuel identique, en 4 phases (un commit par phase) :

1. **Couche de données** : `src/lib/data` (types, données factices, fonctions de lecture) et `src/lib/actions.ts` (actions factices). Toutes les pages ont été rebranchées dessus.
2. **Suppression du backend** : routes API, clients Supabase et IA, scrapers, onboarding, page Documents, composants inutilisés, anciens fichiers d'agents, dépendances `@supabase/supabase-js`, `openai` et `@google/generative-ai`.
3. **Données factices** : 12 opportunités, 3 rapports (complet, catégorie, croisé) et un profil. Les sources, les collectes et les signaux sont volontairement vides. Tous les KPI sont calculés à partir des données, y compris les tendances sur 7 jours.
4. **Nettoyage** : code mort supprimé, gros fichiers découpés (profil, liste du dashboard, fenêtres), libellés d'affichage partagés dans `src/components/opportunities/display.ts`.

À chaque phase, des captures Playwright (1440×900) ont été comparées pixel par pixel. Le dossier `screenshots/` est ignoré par git et Playwright est installé en devDependency pour ça.

**MVP Guichet-Emplois, étape 1** : fondation du pipeline Python dans `pipeline/` (`.venv`, DuckDB, pytest), script `explore.py` qui lit un fichier mensuel en TSV UTF-16, et premier test. Voir `docs/projet.md`.

**MVP Guichet-Emplois, étape 2** : collecte automatique avec `pipeline/download.py` (API CKAN, anglais seulement, vérification de l'en-tête UTF-16, journal `data/raw/manifest.csv`) et tests sans réseau. Les 46 mois sont collectés ; juin à septembre 2024 ont un autre format, à gérer à l'étape 3.

**MVP Guichet-Emplois, étape 3** : chargement des 46 mois dans DuckDB avec `pipeline/load.py` (3 formats, un mois par transaction, contrôles avec ROLLBACK) et marquage des republications (vue `postings_flagged`). Chiffres clés : 3 895 879 offres, dont 31,8 % de republications (60 jours, même clé de contenu).

**MVP Guichet-Emplois, étape 4** : indice d'automatisabilité des 516 codes CNP à partir d'OaSIS 2025 (`pipeline/reference.py`, `pipeline/automation.py`, `pipeline/sql/automation_index.sql`). Il couvre 99,18 % des offres et reste stable si on change les poids (Spearman de 0,965), mais il dépend du choix d'exclure le manuel. Le seuil de la vitrine sera fixé à l'étape 5.

**MVP Guichet-Emplois, étape 5** : les 4 scores et le score général par métier, sur les offres uniques (2,54 millions) et sur toutes les offres (`pipeline/scores.py`). La vitrine compte 50 métiers (centile ≥ 75, au moins 200 offres, travail d'information), et le classement est robuste (Spearman de 0,82 à 0,98). Depuis 2023, la part des métiers automatisables passe de 16,1 % à 14,2 % des offres (−11,7 %), alors que celle du témoin monte de 43,5 % à 46,6 % (+7,2 %) ; la baisse est une pente depuis fin 2025, visible dans les 2 flux.

**MVP Guichet-Emplois, étape 6** : les résultats sont publiés dans Supabase (12 tables `mi_`, 28 114 lignes, environ 5 Mo) avec `pipeline/publish.py`, en une transaction idempotente ; la RLS laisse la clé anon lire, jamais écrire. Les 3,9 millions d'offres restent sur le Mac.

**MVP Guichet-Emplois, étape 8** : couche de données Supabase (`src/lib/data/occupations.ts` : vitrine, fiche, Méthode, Sources) par l'API REST, sans nouvelle dépendance, et feature flag `NEXT_PUBLIC_MVP_MODE` qui masque les pages hors MVP. Testé avec `npm test` (fonctions pures) et pytest (colonnes lues = colonnes de la migration), puis en direct : 50 métiers dans la vitrine, 296 notés, écriture refusée (401).

**MVP Guichet-Emplois, étape 9a** : provinces et secteurs de la fiche publiés dans 2 nouvelles tables (migration `0002_provinces_secteurs.sql`, 9 301 lignes, cumul sur 12 mois, offres uniques ; secteur pour les offres directes seulement), et `getOccupation` les lit. Les sommes sont testées (provinces = offres sur 12 mois, secteurs = offres directes).

**MVP Guichet-Emplois, étape 9b** : la liste `/occupations` (les 50 métiers de la vitrine, classés par score général) et l'entrée « Métiers » du menu en mode MVP, à la place d'« Opportunités » (`/opportunities` répond 404 en mode MVP). La fiche suit à l'étape 9c.

**MVP Guichet-Emplois, étape 9c** : la fiche `/occupations/[code]` (score général, 4 sous-scores avec leur mesure brute, courbe de la part mensuelle, provinces, secteurs, 5 intitulés, et une note pour les cas documentés). Une répartition sur moins de 30 offres n'affiche pas de % (3 métiers de la vitrine ont moins de 30 offres directes).

**MVP Guichet-Emplois, étape 10** : en mode MVP, la page Sources montre les 2 sources, la licence, la publication et les 46 chargements ; la nouvelle page Méthode (`/methodology`, entrée « Méthode » du menu) explique l'indice, les scores, les poids, la robustesse, la comparaison avec le groupe témoin et les limites. Tous les résultats affichés viennent de Supabase. Sans le flag, l'ancienne page Sources est inchangée.

**MVP Guichet-Emplois, étape 11a** : 8 familles de tâches pour les 50 métiers de la vitrine (sous-grande catégorie CNP, « Autres » sous 3 métiers), décrites par leurs 3 activités OaSIS caractéristiques, calculées par `pipeline/families.py` et publiées (migration `0003_familles.sql`). Les 8 familles ont une part en baisse sur un an. L'ancien tableau de bord est marqué par le tag Git `tableau-de-bord-v0` avant son remplacement en mode MVP.

**MVP Guichet-Emplois, étape 11b** : le gabarit des phrases des familles (validé par Gabriel, testé) et le tableau de bord MVP, fixe et sans défilement (titre, 4 KPI, la part des offres des 2 groupes en base 100, les familles en bref, « Constat » à droite), et la page Familles (`/families` : les 8 familles en détail, puis les métiers en hausse et en baisse, cas documentés signalés par un astérisque). Les boutons factices et les tendances sur 7 jours ne sont pas affichés en mode MVP.

**MVP Guichet-Emplois, étape 12 : abandonnée** (décidé par Gabriel le 3 décembre 2026). L'IA pour les intitulés ambigus n'est pas nécessaire : le code CNP officiel est présent pour plus de 97 % des offres, et les textes de l'app viennent d'un gabarit testé, sans IA.

**Page Méthode, explications** (après l'étape 11) : les sections 3 (les 4 scores et le score général), 4 (robustesse) et 5 (groupe témoin) sont réécrites pour un lecteur non technique : une question par score, un exemple de rang centile, comment lire Spearman et le top 20, pourquoi un groupe témoin et ce que montrent les 2 tests. Le tableau des poids passe dans la section 4, où servent les autres jeux de poids. Le résumé de la robustesse (plus faible corrélation, plus petit top 20) est calculé par `summarizeRobustness` (testée), jamais écrit en dur.

**MVP Guichet-Emplois, étape 11d (PR 1)** : `pipeline/report.py` écrit l'édition figée du rapport « insights » (`src/lib/data/report-edition.json`, décembre 2026) : tendance des 2 groupes, pente mensuelle par flux, vitrine, repères par famille, effet de dose. Trouvé en chemin : 59 % des offres de *Business management consulting* (11201) sont des techniciens HVAC mal classés à la source (voir docs/projet.md, « Cas notés »).

**MVP Guichet-Emplois, étape 11d (PR 2)** : la page `/rapport` (entrée « Rapport » du menu, mode MVP) : l'essentiel en 5 lignes, 5 insights, les repères par famille et ce que les données ne disent pas, rédigés par `buildReport` à partir de l'édition ; chaque titre est vérifié par `checkClaims`, et la page s'imprime en PDF (A4, 4 pages, sans menu). Revu par Gabriel : titre « La part des offres de bureau automatisables recule depuis fin 2025 », plus de « s'accélère », moins de chiffres, groupes définis dans le rapport, sigles des intitulés en majuscules. **C'est le dernier ajout avant la mise en ligne.**

**MVP Guichet-Emplois, étape 11e** : l'en-tête et le menu du MVP perdent ce qui venait du SaaS (Today/Week/Month, Admin User, cloche, Compte, Déconnexion), rangé dans le tag Git `saas-v1` et toujours visible sans le flag. À la place : la recherche d'un métier (`/occupations?q=…`), le badge « MVP · version de démonstration », le bouton « Guide ? » et l'auteur avec ses liens en bas du menu (`src/lib/author.ts`).

**MVP Guichet-Emplois, étape 11f (V2 « Du signal à l'action »)** : l'app dit où agir. Chaque métier classé a une fiche opportunité en tête de sa fiche (pourquoi ce signal, où, quelles tâches, qu'en faire), tirée des « Fonctions principales » d'OaSIS (`oasis-duties.json`) et d'une règle tâche → piste écrite à la main (`opportunity.ts`, sans IA). Le tableau de bord montre le top 10 des opportunités (hors 11201, code à vérifier) ; le rapport devient « Où sont les opportunités d'automatisation » (15 cas dans 8 familles, chaque affirmation vérifiée ; l'ancien est rangé sous le tag `rapport-v1`) ; la grille de lecture devient « Du signal à l'action en 3 étapes », et la page Méthode montre la règle. 7 PR empilées sur la branche `v2-opportunites` (#23 à #29), plus une 8ᵉ pour les corrections de la relecture finale (#30), sans migration Supabase. La refonte « Tâches » (11g) en remplace la partie centrée sur le métier.

**MVP Guichet-Emplois, étape 11g (refonte « Tâches » de la V2)** : l'app met les tâches au centre. Une nouvelle page « Tâches » (`/taches`, juste après le tableau de bord) classe les 10 types de tâches répétitives par la demande (les offres des métiers classés qui les font, d'après OaSIS : 40 métiers sur 47, 49 945 offres sur 12 mois), avec leur signal (fort, moyen, faible), leur tendance sur un an (toutes reculent, la programmation le moins), leurs domaines, leurs secteurs et leurs métiers. Pour les 55 couples tâche × métier qui ressortent (les 5 métiers qui pèsent le plus dans chaque tâche, et ceux dont la part monte), une proposition rédigée par IA (Claude, dans une session Claude Code, d'après `docs/ia/consigne-propositions.md`) donne l'approche, l'application métier, l'automatisabilité estimée et ce qui reste humain ; `npm run propositions -- a-faire` dit ce qui reste à rédiger à chaque publication. Le tableau de bord montre les 5 tâches les plus demandées, la fiche métier ses tâches et ses propositions, le rapport devient « Tâches automatisables encore demandées » (6 pages, chaque affirmation vérifiée), et la grille de lecture et la page Méthode suivent. La piste tirée d'une règle et le top 10 des métiers sont retirés. 7 PR empilées sur #30 (#31 à #37), plus une 8ᵉ pour les corrections de la relecture finale (#38), sans migration Supabase ni dépendance. **C'est le dernier changement de structure avant la mise en ligne.**

**MVP Guichet-Emplois, étape 11h (fiche métier refaite)** : la fiche d'un métier répond, dans l'ordre, à « quel métier, et est-il demandé ? » (l'en-tête avec son domaine et les 4 scores), « que fait-il concrètement ? » (ses tâches principales, rédigées par IA à partir d'OaSIS, avec le badge « Automatisable ») et « comment intervenir ? » (au plus 3 pistes : approche, tâche visée, comment, ce qui reste humain), puis le signal (Fort, Moyen ou Faible d'après le score Demande, une phrase sans chiffre et la courbe mensuelle). Les 50 fiches sont dans `occupation-profiles.json`, rédigées dans une session Claude Code d'après `docs/ia/consigne-fiches.md` et contrôlées par `npm run fiches -- verifier` (chaque tâche OaSIS reprise, badge seulement sur une source typée, interventions sur des tâches badgées). La carte « Opportunité » est retirée. 11201 (59 % d'offres d'un autre métier) passe en « Non classé » dans la liste et sur sa fiche (#45). 5 PR empilées sur #38 (#41 données, #42 page, #43 corrections de la relecture, #44 fiche centrée sur l'automatisable : seulement les tâches automatisables, chacune avec son type et un nom d'action, « Interventions possibles », signal en bandeau, domaine sous le titre), sans migration ni dépendance. La page Tâches est à revoir ensuite.

**MVP Guichet-Emplois, étape 11j (page Tâches en index des fiches)** : seules la liste des métiers et la fiche produisent du contenu ; la page Tâches devient l'index des fiches. Un métier compte dans un type si sa fiche montre une tâche de ce type (11 couples métier × type d'OaSIS n'apparaissaient pas sur la fiche, comme 14100 sous Commandes), et chaque type se déplie sur ses métiers : nom lié à la fiche, offres, tâche et titre de l'intervention avec son approche. Le rapport montre l'intervention de la fiche ; le guide et la page Méthode suivent. Les 55 propositions IA, leur script et leur consigne sont retirés (tag Git `propositions-v1`). Toujours 40 métiers sur 47 avec une tâche ; 5 signaux forts au lieu de 7, 3 tâches au-dessus d'1 offre sur 3 au lieu de 4. Une PR empilée sur #45, sans migration ni dépendance. Le filtre Familles (11k) suit.

**MVP Guichet-Emplois, étape 11k (Familles en filtre)** : la page Familles est supprimée (et son entrée du menu) ; la liste des métiers a une rangée de boutons par famille, avec leur nombre de métiers (`?famille=14`, combinée avec le tri et la recherche). Le tableau de bord mène à la liste filtrée. Les « métiers en hausse et en baisse », qui n'étaient que sur cette page, sont retirés : la colonne « Évolution sur 1 an » de la liste se trie. Une PR empilée sur 11j, sans migration ni dépendance.

**MVP Guichet-Emplois, étape 11l (tableau de bord en 3 questions)** : un bloc par question de l'app. 3 KPI (dont le constat contre le groupe témoin), un nuage de points Demande × évolution des métiers (offres sur 12 mois en échelle log, évolution sur 1 an, médiane des offres, clic vers la fiche), les 5 tâches les plus demandées et les interventions des fiches par approche avec un exemple. Retirés : graphique base 100, colonne de droite, familles et leur fenêtre. Seuls 8 métiers sur 48 sont en hausse. Une PR empilée sur 11k, sans migration ni dépendance. La grille de lecture devient « Comment lire l'app » : les 3 questions, où trouver chaque réponse et comment la lire, sans consignes. La page Méthode est réécrite pour la lecture : mêmes faits et chiffres, mais une phrase d'essentiel par section, des sous-titres, des paragraphes courts, des listes et des définitions alignées au lieu des énumérations séparées par des « ; ».

**MVP Guichet-Emplois, étape 7** : CI GitHub Actions (`.github/workflows/ci.yml`) : lint sans avertissement, build et pytest à chaque PR vers `main`, en 2 jobs parallèles, sans aucun secret.

**MVP Guichet-Emplois, étape 11c** : la grille de lecture (`src/components/ReadingGuide.tsx`), ouverte d'elle-même à la première visite (clé `mi-guide-vu` dans `localStorage`) et rouvrable avec le bouton « ? » de l'en-tête, en mode MVP seulement. Elle décrit les données, les pages, la lecture d'un score et les limites ; ses seuls chiffres (offres, période, métiers de la vitrine) viennent de `getGuideFacts()`, qui renvoie null si Supabase ne répond pas.

## Décisions

- **Rendu à chaque requête** : `export const dynamic = "force-dynamic"` dans `src/app/layout.tsx`. Sans ça, le build figeait le dashboard et ses chiffres ne suivaient pas les données.
- **« Mes Documents »** pointe vers `/reports`, puisque la page Documents est supprimée.
- **Les fenêtres « Lancer une collecte » et « Générer un rapport »** sont gardées telles quelles (cartes, choix, textes). Leurs boutons appellent les actions factices.
- **Le nom et le rôle du header** viennent du profil (`display_name`, `role`).
- **Les badges d'évolution du dashboard** comparent avec l'état d'il y a 7 jours. Ils sont masqués quand il n'y a rien à comparer.

## Ce qui reste à brancher

### Backend

- [x] Lire Supabase pour le MVP (étape 8) : fonctions consacrées aux métiers dans `src/lib/data/occupations.ts`.
- [ ] Après le MVP : sur la liste des métiers, un bouton « tous les métiers notés (296) » (`getOccupations({ showcaseOnly: false })` existe déjà). Écarté du MVP : le plan ne le demande pas.
- [ ] Après le MVP : brancher aussi les fonctions de l'ancienne app (opportunités, rapports, profil), puis supprimer `mock.ts` et `mock-reports.ts`.
- [ ] Réécrire `src/lib/actions.ts` : collecte, analyse IA, génération de rapports, sauvegarde du profil, résumé IA.
- [ ] Ajouter les sources (Hacker News, Reddit, France Travail, Indeed via Apify), les collectes et les signaux. La page Sources et les KPI « Sources actives » et « Données brutes » les attendent.
- [ ] `signal_count` est un champ de l'opportunité et n'est pas recalculé à partir des signaux : décider lequel fait foi.
- [ ] Les identifiants de rapport renvoyés par `generateReport` doivent exister, sinon la page affiche une 404.

### Textes écrits en dur, à mettre à jour avec le backend

- [ ] Les fenêtres « Lancer une collecte » et « Générer un rapport » (`src/components/modals/*Options.tsx`) et la page Rapports citent LinkedIn, Upwork, G2, Wellfound… et Gemini.
- [ ] Le rapport par catégorie affiche « Moteur : Gemini 2.5 Flash ».
- [ ] La page Mon Profil affiche « Complétez d'abord l'onboarding » quand il n'y a pas de profil, alors que l'onboarding n'existe plus.

### Après le MVP

- [ ] Script `pipeline/migrate.py` : appliquer les migrations en attente avec `SUPABASE_DB_URL` (comme `publish.py`), dans une transaction, en les notant dans une table `mi_schema_migrations`, pour ne plus coller le SQL à la main. La relecture de chaque migration (🔴) reste obligatoire. À tester sur la 0003, déjà appliquée : rien ne doit se passer. Décidé avec Gabriel à l'étape 11a.
- [ ] Page Méthode : ajouter les parts par mois et par flux (offres directes et partenaires) et le détail par FEER (données déjà publiées).

### Interface non fonctionnelle (visible mais sans effet)


- [ ] Header : recherche, sélecteur Today / Week / Month, cloche. (Les flèches précédent / suivant fonctionnent depuis l'étape 11b.) L'avatar vient de dicebear.com (image externe).
- [ ] « Aide » mène à `/help` (404) et « Déconnexion » n'a pas d'action.
- [ ] Le bouton « Générer le Rapport IA » de la fiche opportunité n'a pas d'action.

### Points techniques

- [ ] Passer le Mac et la CI de Python 3.9 (plus maintenu depuis octobre 2025) à Python 3.13 : installer 3.13, recréer `.venv`, relancer `pytest`, puis mettre `python-version: "3.13"` et `runs-on: ubuntu-latest` dans `.github/workflows/ci.yml`. En attendant, le job Pipeline tourne sur Ubuntu 24.04, le dernier qui fournit 3.9. À faire avant l'étape 13.

- [ ] Les classes `plugin-noscrollbar` et `animate-in` / `fade-in` / `slide-in-*` ne sont définies nulle part (`globals.css` ne fait qu'importer Tailwind) : elles n'ont aucun effet. On les a gardées pour ne pas toucher au rendu.
- [ ] Au build, Recharts affiche un avertissement sur la taille des graphiques (« width(-1) and height(-1) ») : il est sans effet à l'écran.
