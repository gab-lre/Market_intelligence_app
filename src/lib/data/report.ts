// Le rapport « Tâches automatisables encore demandées » (refonte « Tâches ») : une édition figée, lue
// dans le fichier écrit par pipeline/report.py, avec les tâches OaSIS (pipeline/duties.py) et les
// propositions rédigées par IA (task-proposals.json). Aucune requête : le rapport ne change qu'avec
// une nouvelle édition, ou de nouvelles propositions.
import edition from './report-edition.json'
import oasisDuties from './oasis-duties.json'
import type { ReportEdition } from './report-context'
import taskProposals from './task-proposals.json'
import type { TaskProposal } from './tasks'
import { buildTasksReport, type TasksReport } from './tasks-report'

/** Le rapport rédigé ; lève une erreur si une affirmation n'est plus vraie dans l'édition. */
export function getTasksReport(): TasksReport {
  return buildTasksReport(edition as ReportEdition, oasisDuties.duties,
    taskProposals.proposals as Record<string, TaskProposal>)
}
