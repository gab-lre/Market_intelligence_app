# Page Tâches en index des fiches (étape 11j) : plan d'implémentation

> **Pour les agents :** sous-compétence requise : superpowers:subagent-driven-development (recommandée) ou superpowers:executing-plans, tâche par tâche. Les étapes sont des cases à cocher (`- [ ]`).

**But :** la page Tâches, le tableau de bord et le rapport lisent les tâches et les interventions des fiches (`occupation-profiles.json`). Les 55 propositions IA disparaissent.

**Architecture :**
- `buildTaskRanking` (`src/lib/data/tasks.ts`) ne lit plus les tâches OaSIS ni les propositions. Il lit les vues des fiches (`OccupationProfileView`, `occupation-profile.ts`) : un métier fait un type si sa fiche a une tâche de ce type.
- Le dépliant de la page Tâches devient un tableau de métiers liés à leur fiche.
- Le rapport montre l'intervention de la fiche à la place de la proposition.
- On supprime ensuite les propositions, leur script et leur consigne.

**Stack :** Next.js 16, React 19, TypeScript strict, `node --test` (Node 24), sans nouvelle dépendance.

**Conception :** `docs/superpowers/specs/2026-12-06-taches-index-familles-filtre-design.md` (le filtre Familles, 11k, aura son propre plan).

**Écart avec la conception :** elle prévoyait 3 PR (données, page, retrait). Les données et la page passent dans la même PR (tâche 2). La raison : retirer `selected`, `proposal`, `TOP_PER_TASK` et `RISING_PCT` casse le build tant que la page Tâches, le rapport et la page Méthode les lisent encore. Le découpage devient donc :
- PR 1 `taches-index-donnees` : tâches 1 et 2 ;
- PR 2 `taches-retrait-propositions` : tâche 3.

## Contraintes générales

- Les pages et les composants ne lisent les données que via `src/lib/data`. Aucun calcul dans `src/app` ni `src/components`.
- Code et commentaires en français, noms en anglais. Un fichier de `src/lib/data` testé par `node --test` importe les `.ts` avec leur extension.
- Mise en page du MVP : cartes `rounded-[24px] p-6`, `gap-2`. Les badges, textes et notes reprennent `BADGE`, `TEXT`, `NOTE` et `APPROACH_LABEL` de `src/components/tasks/display.ts`.
- Une espace insécable avant « : », « % », « » » et après « « » dans tout texte affiché.
- Aucun texte nouveau ne dit plus que les données (voir la mémoire « report-claims-must-match-data ») : une intervention est une piste rédigée par IA, jamais une recommandation.
- À chaque commit : `npm test`, `npm run lint -- --max-warnings=0`, `npm run build`, `npm run fiches -- verifier` passent.
- Commits en français, se terminant par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Ne jamais pousser.

## Chiffres attendus (simulés sur l'édition de décembre 2026)

| Rang | Type | Métiers (avant → après) | Demande (avant → après) | Signal |
|---|---|---|---|---|
| 1 | documents | 26 → 24 | 29 186 → 27 726 | fort |
| 2 | demandes | 8 → 8 | 21 851 → 21 851 | fort |
| 3 | planification | 11 → 10 | 22 456 → 20 336 | fort |
| 4 | facturation | 9 → 7 | 18 672 → 16 158 | fort |
| 5 | saisie | 13 → 12 | 21 830 → 14 466 | fort |
| 6 | classement | 9 → 7 | 16 266 → 12 844 | **moyen** (était fort) |
| 7 | commandes | 7 → 5 | 11 327 → 8 708 | moyen |
| 8 | donnees | 11 → 10 | 14 640 → 8 033 | moyen |
| 9 | verification | 10 → 10 | 7 158 → 7 158 | moyen |
| 10 | programmation | 3 → 3 | 3 321 → 3 321 | faible |

Ce qui ne change pas :
- 40 métiers sur 47 ont au moins une tâche, pour 49 945 offres.
- Les 10 types reculent sur un an.

Ce qui change :
- 3 types dépassent 1 offre sur 3 (il y en avait 4).
- On passe de 7 signaux forts à 5.

## Points à surveiller

1. **Une ligne qui renvoie vers une fiche muette.** Tout métier rangé sous un type doit avoir, dans sa fiche, une tâche de ce type. Le test est dans la tâche 2.
2. **Un métier sans intervention pour ce type.** C'est permis : la consigne exige au moins une intervention par fiche, pas une par tâche. Le tableau montre alors « — » et le rapport ne choisit pas ce métier. Le test est dans la tâche 2.
3. **Un métier avec 2 tâches du même type** (par exemple 2 tâches « documents ») : il compte une seule fois dans la demande, et ses 2 noms de tâche sont affichés. Le test est dans la tâche 2.
4. **Un métier écarté (11201) ou non classé** : il n'est rangé sous aucun type, même si sa fiche a des tâches. Le test existant est gardé dans la tâche 2.
5. **Le lien `/taches#type`** (le badge de la fiche, le tableau de bord, le rapport) ouvre toujours le bon dépliant : `OpenFromHash` n'est pas touché. On le vérifie en direct dans la tâche 2.

---

### Task 1 : le type de la tâche visée par chaque intervention

**Fichiers :**
- Modifier : `src/lib/data/occupation-profile.ts`
- Tester : `src/lib/data/occupation-profile.test.mjs`

**Interfaces :**
- Produit :
  - `ProfileInterventionView` gagne `taskType: TaskType`, le type de la tâche visée ;
  - `profileViews(profiles: Record<string, ProfileContent>, duties: Record<string, string[]>): Record<string, OccupationProfileView>` donne la vue de chaque métier qui a une fiche.

- [ ] **Étape 1 : écrire les tests qui échouent**

```js
test('occupationProfile : chaque intervention porte le type de la tâche qu\'elle vise', () => {
  const v = occupationProfile('11100', profiles, duties)
  for (const i of v.interventions) {
    assert.equal(i.taskType, v.tasks.find(t => t.name === i.taskName).type)
  }
})
test('profileViews : une vue par métier qui a une fiche', () => {
  const all = profileViews(profiles, duties)
  assert.deepEqual(Object.keys(all).sort(), Object.keys(profiles).sort())
  assert.deepEqual(all['11100'], occupationProfile('11100', profiles, duties))
})
```

- [ ] **Étape 2 :** lancer `npm test`. Attendu : les 2 tests échouent (`taskType` est indéfini, `profileViews` n'existe pas).
- [ ] **Étape 3 :** ajouter `taskType` (le type de `p.tasks[i.task - 1]`, calculé avec `taskType`) et écrire `profileViews` dans `occupation-profile.ts`.
- [ ] **Étape 4 :** lancer `npm test`. Attendu : tout passe.
- [ ] **Étape 5 :** pas de commit séparé. La tâche 2 forme la même PR, et le build doit rester vert à chaque commit.

### Task 2 : le classement lit les fiches, la page Tâches devient un index, le rapport montre les interventions

**Fichiers :**
- Modifier :
  - `src/lib/data/tasks.ts`
  - `src/lib/data/tasks-data.ts`
  - `src/lib/data/report.ts`
  - `src/lib/data/tasks-report.ts`
  - `src/lib/data/index.ts`
  - `src/components/tasks/TaskDetail.tsx`
  - `src/components/report/ReportTask.tsx`
  - `src/app/taches/page.tsx`
  - `src/app/methodology/page.tsx` (section 6)
  - `src/components/ReadingGuide.tsx` (étape 3)
- Supprimer :
  - `src/components/tasks/ProposalBlock.tsx`
  - `src/components/tasks/ProposalBox.tsx`
  - `AUTOMATABLE_LABEL` dans `src/components/tasks/display.ts`
- Tester : `src/lib/data/tasks.test.mjs`, `src/lib/data/tasks-report.test.mjs`

**Interfaces :**
- Consomme (tâche 1) : `profileViews` et `ProfileInterventionView.taskType`.
- Produit :

```ts
// tasks.ts
export interface TaskOccupation {
  code: string; name: string; family: string | null; n12m: number; changePct: number | null
  /** Ses tâches de ce type, telles que sa fiche les nomme, dans l'ordre de la fiche. */
  tasks: string[]
  /** Ses interventions sur ces tâches (vide si aucune). */
  interventions: ProfileInterventionView[]
}
export function buildTaskRanking(
  occupations: TaskOccupationInput[], profiles: Record<string, OccupationProfileView>,
): TaskRanking
// tasks-report.ts
export interface ReportTaskOccupation { code: string; name: string; task: string; intervention: ProfileInterventionView }
export function checkTaskClaims(e: ReportEdition, profiles: Record<string, OccupationProfileView>): TaskClaimId[]
export function buildTasksReport(e: ReportEdition, profiles: Record<string, OccupationProfileView>): TasksReport
// TaskClaimId : 'top_tasks_have_proposals' devient 'top_tasks_have_interventions'
```

- On retire de `tasks.ts` :
  - les constantes et fonctions `TOP_PER_TASK`, `RISING_PCT`, `selectForProposal`, `proposalKey`, `dutiesOfType` ;
  - les champs `selected`, `proposal` et `duties` de `TaskOccupation`.
- `TaskProposal` reste jusqu'à la tâche 3 : `proposals.ts` l'importe encore.
- `import type` depuis `occupation-profile.ts` : un import de type seulement, donc pas d'import circulaire à l'exécution.

- [ ] **Étape 1 : réécrire `tasks.test.mjs` sur les vraies fiches**
  - Données : `const profiles = profileViews(read('./occupation-profiles.json').profiles, duties)` et `const ranking = buildTaskRanking(occupations, profiles)`.
  - On supprime les tests de `selectForProposal` et de la proposition.
  - On garde `taskSignal`, `taskTrend`, `trendDirection`, `toTaskOccupation`, `describeTrends` et `topTasks`.
  - Nouvelles assertions :

```js
assert.deepEqual(ranking.tasks.map(t => t.type), ['documents', 'demandes', 'planification', 'facturation',
  'saisie', 'classement', 'commandes', 'donnees', 'verification', 'programmation'])
assert.equal(ranking.nRanked, 47); assert.equal(ranking.nWithTasks, 40)
assert.equal(task('classement').signal, 'moyen')
// 1. Une ligne ne renvoie jamais vers une fiche muette
for (const t of ranking.tasks) for (const o of t.occupations) {
  const own = profiles[o.code].tasks.filter(x => x.type === t.type).map(x => x.name)
  assert.ok(own.length > 0); assert.deepEqual(o.tasks, own)
  assert.ok(o.interventions.every(i => i.taskType === t.type))
}
assert.ok(!task('commandes').occupations.some(o => o.code === '14100'))  // OaSIS le rangeait là, sa fiche non
// 2. Un métier sans intervention pour ce type reste listé, avec interventions = []
//    (trouver un cas réel en lisant les fiches ; sinon, construire une vue de test à la main)
// 3. 2 tâches du même type : le métier est compté une fois, et ses 2 noms sont gardés
// 4. 11201 n'est rangé nulle part ; un métier non classé non plus
```

- [ ] **Étape 2 :** lancer `npm test`. Attendu : échec, car `buildTaskRanking` attend encore `duties` et `proposals`.
- [ ] **Étape 3 : modifier `buildTaskRanking`.** Un métier fait le type si `profiles[code]?.tasks` en a une. `tasks` reçoit les noms de ces tâches, et `interventions` les interventions dont `taskType` est ce type. Le reste du calcul ne change pas (demande, part, signal, tendance, domaines, secteurs). On met aussi à jour le commentaire d'en-tête du fichier.
- [ ] **Étape 4 :** dans `tasks-data.ts` et `report.ts`, construire `profileViews(occupationProfiles.profiles, oasisDuties.duties)` et le passer au classement. Retirer l'import de `task-proposals.json`. Dans `index.ts`, ajouter l'export du type `ProfileInterventionView` s'il manque.
- [ ] **Étape 5 : réécrire `tasks-report.test.mjs`.**
  - Assertions :
    - `checkTaskClaims(EDITION, profiles)` donne `[]` ;
    - chacune des 5 premières tâches (`['documents','demandes','planification','facturation','saisie']`) montre 2 métiers différents ;
    - chaque métier montré a `intervention.taskType === t.type` et `task` est le nom de la tâche visée par l'intervention ;
    - la préférence pour les métiers pas encore cités est gardée ;
    - sans interventions de type `documents`, on obtient `top_tasks_have_interventions`.
  - Pour les codes exacts : lancer le rapport une fois, vérifier les métiers dans leurs fiches, puis les écrire dans le test.
  - « L'essentiel » nomme maintenant 3 tâches au-dessus d'1 offre sur 3 (au lieu de 4) et 5 signaux forts.
  - Le test de l'astérisque injecte une vue de fiche pour `32124` à la place d'une proposition.
- [ ] **Étape 6 : modifier `tasks-report.ts`.**
  - `pickShown` choisit parmi les métiers qui ont au moins une intervention de ce type. Chaque métier montré reprend la 1re de ces interventions et le nom de sa tâche.
  - Le compte des approches porte sur toutes les interventions des métiers classés rangés dans le classement.
  - Les textes à changer :
    - `topTasksIntro` : « Pour chacune des 5 tâches les plus demandées : 2 métiers, la tâche de leur fiche et l'intervention possible qu'elle propose. Ce sont les 2 plus demandés qui ont une intervention pour cette tâche et ne sont pas déjà cités plus haut (à défaut, les plus demandés de ceux déjà cités) ; la page Tâches les montre tous. Sur les N interventions des métiers classés, … outil existant, … assistant IA, … automatisation d'un processus. »
    - `notSaid[0]` : « Ce que vaut une intervention : rédigée par IA à partir des seules tâches OaSIS du métier, … » (la suite reste la même).
    - La note « Propositions » devient : « Tâches et interventions : rédigées par Claude (Anthropic) dans Claude Code, avec une consigne versionnée, à partir des tâches OaSIS du métier (sa fiche) ; le type d'une tâche vient de la règle de l'app. »
    - La note « Tâches : … citées telles quelles » disparaît (le rapport ne cite plus OaSIS).
    - La 1re ligne de l'essentiel : « au moins une tâche automatisable sur sa fiche » au lieu de « dans leur description officielle ».
- [ ] **Étape 7 :** lancer `npm test`. Attendu : tout passe.
- [ ] **Étape 8 : `ReportTask.tsx`.** Par métier : son nom (lien vers la fiche), le nom de sa tâche en gras, le titre de l'intervention avec le badge `APPROACH_LABEL`, puis `how` (`TEXT`) et « Reste humain : » `human` (`NOTE`). C'est la présentation de `InterventionsCard`, en plus compact.
- [ ] **Étape 9 : `TaskDetail.tsx`.**
  - Un seul tableau, sous une note : « Les métiers qui font cette tâche, du plus au moins demandé. Le détail de chaque intervention est sur la fiche du métier. »
  - Colonnes :
    - « Métier » : un `Link` vers `/occupations/[code]` ;
    - « Offres, 12 mois » : `formatInt` ;
    - « Tâche (fiche) » : les noms joints par « · » ;
    - « Intervention » : le titre et le badge d'approche, une ligne par intervention, ou « — ».
  - On retire « Ce que ça recouvre », « Où » et « Aussi dans cette tâche ».
  - On supprime `ProposalBlock.tsx`, `ProposalBox.tsx` et `AUTOMATABLE_LABEL`.
- [ ] **Étape 10 : `taches/page.tsx`.**
  - Le sous-titre : « Les 10 types de tâches automatisables des fiches métier, du plus au moins demandé. Chaque type mène aux fiches des métiers qui le font. Une tâche est demandée par les offres des métiers qui la font. »
  - Le 1er chiffre : « ont au moins une tâche automatisable sur leur fiche. »
  - Le 2e point de « Ce que ces données ne disent pas » : « Si une intervention convient à un employeur. Elle est rédigée par IA à partir des tâches du métier, … »
- [ ] **Étape 11 : page Méthode, section 6.**
  - Titre : « 6. Des tâches aux fiches ».
  - On retire le paragraphe des propositions (`TOP_PER_TASK`, `RISING_PCT`, `npm run propositions`).
  - On dit qu'un métier compte dans un type si sa fiche a une tâche de ce type, et que le type vient de la 1re tâche OaSIS typée qu'elle reprend.
  - La ligne 223 ne cite plus « les propositions de la page Tâches ».
- [ ] **Étape 12 : guide, étape 3.** Le titre devient « Ouvrir la fiche du métier » et le texte dit : « sa tâche, l'intervention possible et ce qui reste humain ». On met aussi à jour le commentaire de la ligne 10.
- [ ] **Étape 13 : vérifications.**
  - `npm test`, `npm run lint -- --max-warnings=0`, `npm run build` et `npm run fiches -- verifier` passent.
  - `grep -rn "selected\|\.proposal\b\|TOP_PER_TASK\|RISING_PCT" src` ne trouve plus rien dans le code des tâches.
  - En direct (`npm run dev`, mode MVP) :
    - `/taches#facturation` s'ouvre, et chaque nom mène à une fiche qui montre une tâche « Facturation » ;
    - `/rapport` se construit ;
    - le tableau de bord montre les 5 premières tâches (`documents`, `demandes`, `planification`, `facturation`, `saisie`).
  - Captures de `/taches` et `/rapport`.
- [ ] **Étape 14 : commit.**

```bash
git add -A src docs/superpowers/plans
git commit -m "Tâches : le classement lit les fiches, la page devient un index des fiches

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3 : retirer les propositions (PR 2, branche `taches-retrait-propositions`)

**Fichiers :**
- Créer : `src/lib/data/publication.ts`, qui reçoit `tasksHash`, `parseCsv` et `publicationTaskOccupations` de `proposals.ts`. Ils servent encore à `scripts/fiches.mjs` et à `profiles-check.test.mjs`.
- Supprimer :
  - `src/lib/data/task-proposals.json` ;
  - `src/lib/data/proposals.ts` et `src/lib/data/proposals.test.mjs` ;
  - `scripts/propositions.mjs` ;
  - le script `propositions` de `package.json` ;
  - `docs/ia/consigne-propositions.md` ;
  - le type `TaskProposal` (dans `tasks.ts` et dans l'export de `index.ts`).
- Modifier :
  - `scripts/fiches.mjs`, `src/lib/data/profiles-check.ts` et `profiles-check.test.mjs` : leurs imports ;
  - `CLAUDE.md`, `NOTES.md`, `docs/projet.md`.

- [ ] **Étape 1 :** `git switch -c taches-retrait-propositions`, puis `git tag propositions-v1`. Le tag marque le dernier commit qui contient les propositions.
- [ ] **Étape 2 :** déplacer les 3 fonctions et leurs tests dans `publication.ts` et `publication.test.mjs`, à l'identique. Corriger les imports. Lancer `npm test` et `npm run fiches -- verifier`. Attendu : tout passe.
- [ ] **Étape 3 :** supprimer les fichiers listés. `grep -rni "propositions\|task-proposals\|TaskProposal" src scripts package.json` ne doit plus rien trouver, sauf des mots du texte courant (à relire).
- [ ] **Étape 4 : la documentation.**
  - CLAUDE.md : la commande `propositions` et le point « Propositions IA » sont retirés. Les points « Page Tâches », « Rapport » et « Grille de lecture » sont mis à jour. Dans « Tâches des métiers », c'est `npm run fiches -- a-faire` qui signale une tâche modifiée.
  - docs/projet.md : une section « Tâches en index (étape 11j) » avec les chiffres du tableau plus haut, et l'étape 11j cochée 🟠.
  - NOTES.md : un paragraphe pour l'étape 11j.
- [ ] **Étape 5 :** relancer les vérifications de la tâche 2, étape 13, puis `pytest pipeline`. Attendu : tout passe.
- [ ] **Étape 6 : commit.**

```bash
git commit -am "Tâches : retrait des propositions IA, les fiches sont la seule source

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
