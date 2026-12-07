# Tâches en index, Familles en filtre (étape 11j)

## Contexte

But de l'app : répondre à 3 questions. Quels métiers automatisables sont encore demandés (Q1, la liste) ? Que fait chacun (Q2, la fiche) ? Comment un cabinet peut intervenir (Q3, la fiche) ?
Règle de Gabriel : toute autre page mène vers une fiche ou résume les fiches, sans contenu propre.

Aujourd'hui, l'app a 2 textes IA par métier : les 55 propositions de la page Tâches (`task-proposals.json`) et les interventions des fiches (`occupation-profiles.json`). La page Familles ne répond à aucune des 3 questions.

Ce qu'on a trouvé en lisant les données :
- **11 couples métier × type de tâche ne concordent pas.** La page Tâches range ces métiers sous un type d'après OaSIS, mais leur fiche ne montre pas ce type. Par exemple, 14100 est rangé sous Commandes, Horaires et Facturation, et sa fiche ne montre aucune de ces tâches. Un index construit sur OaSIS enverrait donc vers des fiches qui ne parlent pas de la tâche cherchée.
- **Les familles ont des tailles inégales** : 6, 5, 5, 10, 6, 3, 4, et 11 pour « Autres métiers », la plus grande.
- **Les types de tâches aussi** (d'après les fiches) : « Documents et rapports » compte 25 métiers et 28 interventions, « Programmation et tests » 3 métiers et 4 interventions.

## Décisions

- **Décisions de Gabriel**
  - La page Tâches devient un index.
  - Ses 55 propositions sont supprimées.
  - La page Familles devient un filtre sur la liste.
  - Quand on déplie un type de tâche, chaque métier tient en une ligne : son nom (lien vers sa fiche), ses offres sur 12 mois, sa tâche (le nom écrit dans sa fiche), puis le titre de son intervention et son approche. Le détail (comment, ce qui reste humain) reste sur la fiche.
- **Mes choix, à corriger si besoin**
  - Les fiches sont la seule source. Un métier compte dans un type seulement si sa fiche montre une tâche de ce type (le type de la 1re source typée, comme dans `occupationProfile`). La demande, le signal et la tendance sont recalculés ainsi, et les chiffres bougeront un peu.
  - Tous les métiers d'un type sont montrés. La sélection « 5 qui pèsent le plus + en hausse » n'a plus de raison d'être.
  - Le dépliant perd « Ce que ça recouvre » (les citations OaSIS) et « Où » (les secteurs, connus pour seulement 23 % des offres). La ligne du classement garde : rang, tâche, demande, signal, tendance, domaines.
  - Filtre famille : une rangée de boutons au-dessus du tableau, avec le nombre de métiers dans chacun, « Autres » en dernier. Le filtre passe dans l'adresse (`?famille=14`) et fonctionne avec le tri et la recherche. Le rang `#` reste celui de toute la vitrine.
- **Hors de cette étape**
  - Le rapport en 3 à 4 pages. Pour l'instant, il remplace seulement la proposition par l'intervention de la fiche, pour que la suppression du JSON ne le casse pas. Sa refonte est l'étape suivante.

## Esquisses

```
Métiers automatisables
[Tous 50] [Finance et affaires 6] [Admin. et finance spécialisées 5] [Adjoints admin. 5] [Soutien admin. 10] [Sciences et informatique 6] [Techniciens 3] [Droit et services publics 4] [Autres 11]
#  Métier          Score  Auto Dem Dyn Tens  Offres  Évolution
```

```
▾ 2  Facturation, paie et paiements   16 907 offres · Fort · −24 % · Finance, Soutien admin.
     Métier                      Offres  Tâche (fiche)                  Intervention
     Payroll administrators →     3 120  Préparation de la paie         Paie calculée par logiciel · Outil
     Accounting clerks →          2 870  Encaissement des paiements     Rapprochement automatique · Processus
```

## Découpage (une branche et une PR par sous-étape, empilées sur #45, chacune sous 400 lignes)

### 11j-1 `taches-index-donnees` : le classement lit les fiches
- `src/lib/data/tasks.ts` : `buildTaskRanking` reçoit les fiches (`Record<code, OccupationProfileView>`) à la place de `duties` et `proposals`.
  - Un métier fait un type si sa fiche a une tâche de ce type.
  - Chaque ligne métier porte `tasks` (les noms des tâches) et `interventions` (titre, approche) de ce type.
  - On retire `selectForProposal`, `TOP_PER_TASK`, `RISING_PCT`, `proposalKey`, `dutiesOfType`, `selected` et `proposal`.
- `src/lib/data/occupation-profile.ts` : `ProfileInterventionView` gagne `taskType`, pour regrouper les interventions par type.
- `tasks-data.ts` et `report.ts` construisent les vues avec `occupationProfile` à partir de `occupation-profiles.json` et `oasis-duties.json`.
- `tasks-report.ts` :
  - les métiers montrés sont les 2 plus demandés qui ont une intervention de ce type ;
  - la règle `top_tasks_have_proposals` devient `top_tasks_have_interventions` ;
  - les comptes par approche lisent les interventions.
- Tests : `tasks.test.mjs`, `tasks-report.test.mjs`, `occupation-profile.test.mjs`. Un nouveau test vérifie qu'un métier rangé sous un type a bien une tâche de ce type dans sa fiche.

### 11j-2 `taches-index-page` : la page Tâches en index
- `src/components/tasks/TaskDetail.tsx` est remplacé par le tableau des métiers de l'esquisse. Chaque nom ouvre `/occupations/[code]`, et l'approche s'affiche en badge (mêmes libellés que `InterventionsCard`).
- On supprime `ProposalBlock.tsx` et `ProposalBox.tsx`.
- `src/app/taches/page.tsx` :
  - nouveau sous-titre : la page est un index des fiches ;
  - « Ce que ces données ne disent pas », point 2 : on parle des interventions des fiches, et non plus des propositions.
- On garde `OpenFromHash` (lien `/taches#type`, utilisé par le badge de la fiche, le tableau de bord et le rapport).
- Guide (`ReadingGuide.tsx`, étape 3) : « Ouvrir la fiche du métier » au lieu de « Lire la proposition IA ».
- Page Méthode, section 6 (`src/components/methodology/`) : la sélection et la consigne des propositions sont retirées ; le classement s'appuie sur les tâches des fiches.

### 11j-3 `taches-retrait-propositions` : une seule source de texte IA
- On supprime :
  - `src/lib/data/task-proposals.json` ;
  - `proposals.ts` et `proposals.test.mjs` ;
  - `scripts/propositions.mjs` et le script `propositions` de `package.json` ;
  - `docs/ia/consigne-propositions.md`.
- Avant de supprimer, on pose le tag Git `propositions-v1`, comme pour `rapport-v1`.
- On met à jour CLAUDE.md, NOTES.md et docs/projet.md (nouvelle section « Tâches en index »).

### 11k `familles-filtre` : Familles devient un filtre
- `src/lib/data` :
  - si besoin, `getOccupations` donne `family_code` et `family_label` à chaque métier de la liste (à vérifier dans `occupations.ts`) ;
  - `filterOccupations` et `occupationsUrl` (`transform.ts`, testés) gèrent `famille` ;
  - une fonction pure compte les métiers par famille.
- `src/app/occupations/page.tsx` : la rangée de boutons (un nouveau composant, par exemple `FamilyFilter.tsx` dans `components/occupations/`). `SortHeader` garde `famille` dans ses liens, et le texte « N métiers pour… » en tient compte.
- On supprime `src/app/families/`.
- On garde `FamilyContent`, qu'utilise `FamilyModal` du tableau de bord : on le déplace dans `components/overview/` si `FamilyCard.tsx` ne sert plus qu'à ça.
- Liens :
  - tableau de bord (« Voir le détail », `FamilyModal`) → `/occupations?famille=…` ;
  - on retire l'entrée « Familles » de `Navigation.tsx` ;
  - commentaire de `parent-path.ts`.
- La colonne « Domaines » de la page Tâches pourra mener à `/occupations?famille=…`.

## Vérification

- À chaque PR : `npm test`, `npm run lint -- --max-warnings=0`, `npm run build`, `npm run fiches -- verifier`, `pytest pipeline` (rien ne change côté Python).
- En direct (`npm run dev`, mode MVP), avec des captures :
  - `/taches#facturation` s'ouvre ;
  - chaque métier mène à une fiche qui montre une tâche de ce type (14100 n'apparaît plus sous Commandes) ;
  - `/occupations?famille=14&tri=offres` montre 10 métiers triés ;
  - la recherche et le filtre se combinent ;
  - `/families` répond 404 ;
  - le rapport se construit (ses affirmations sont vérifiées).
- On note dans docs/projet.md les nouveaux chiffres du classement (combien de métiers ont au moins une tâche, signal de chaque type), et on signale tout changement de rang.
