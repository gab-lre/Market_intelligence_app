# Reprise : où on en est

*À lire en premier après un `/clear`. Mis à jour à la fin de chaque étape (40 lignes au plus ; l'historique est dans NOTES.md et docs/projet.md).*

**Dernière mise à jour** : 10 décembre 2026.

## Le but
L'app répond à 3 questions : quels métiers automatisables sont encore demandés au Canada (la liste `/occupations`), que fait chacun et comment un cabinet peut intervenir (la fiche `/occupations/[code]`). Seules ces 2 pages produisent du contenu ; les autres (Tâches, tableau de bord, rapport) mènent aux fiches ou les résument. Gel des fonctionnalités avant la mise en ligne : seulement les restructurations de clarté que Gabriel demande.

## Branches (empilées, rien de poussé ni de fusionné)
- `taches-index-donnees` (sur `non-classe-11201`, PR #45) : étape 11j, page Tâches en index des fiches, propositions IA retirées (tag local `propositions-v1`), rapport simplifié.
- `familles-filtre` (sur `taches-index-donnees`) : étape 11k, page Familles supprimée, filtre `?famille=` sur la liste des métiers.
- `tableau-de-bord-3-questions` (sur `familles-filtre`) : étape 11l, tableau de bord en 3 blocs (graphique Demande × évolution, 5 tâches, interventions par approche), colonne de droite et familles retirées.
- `frontend-polish` (sur `main`) : retouche visuelle des pages du MVP, styles seulement (graisses, bordures au lieu des ombres, arrondis 16 px, cartes aplaties, libellés en casse normale, contrastes, menu, graphique). Captures avant/après dans `screenshots/polish/` (non commitées). Non traité : l'app n'a pas de version mobile.
- `mobile` (sur `frontend-polish`) : version téléphone et tablette des 7 pages du MVP (barre du haut et menu plein écran sous 1024 px, une colonne, tableaux allégés). Affichage ordinateur inchangé. Captures dans `screenshots/mobile/` (non commitées).
- 👉 Gabriel : pousser les 3 branches et le tag, ouvrir les 3 PR (11j et 11k : descriptions du 7 décembre ; 11l : description du 10 décembre).

## Prochaine action
Relecture des PR par Gabriel.

## Décisions ouvertes / à relire
- « Tenue des dossiers des conducteurs » (14404) est rangée sous Facturation par la règle (`TASK_RULES`).
- Mineurs reportés de la relecture 11j : cast `taskType` dans `occupation-profile.ts` (devrait échouer franchement), repli de `pickShown` non testé, `tasks-data.ts` lit encore les secteurs sans s'en servir, `formatDuty` exporté sans usage.

## Fichiers clés
- Données : `src/lib/data/` (point d'entrée `index.ts` ; `tasks.ts`, `tasks-report.ts`, `occupation-profile.ts`, `transform.ts`).
- Pages : `src/app/occupations/`, `src/app/taches/`, `src/app/rapport/`, `src/components/overview/MvpDashboard.tsx`.
- Fiches IA : `src/lib/data/occupation-profiles.json`, `npm run fiches -- verifier`.
- Vérifier : `npm test`, `npm run lint -- --max-warnings=0`, `npm run build`.
- Détail des pages et des scripts : `docs/carte-du-code.md` (par extrait, au besoin).
