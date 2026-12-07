// Le rapport « Tâches automatisables encore demandées » : une édition figée, lue dans le fichier écrit
// par pipeline/report.py, avec les fiches métier (occupation-profiles.json, rédigées par IA, typées avec
// les tâches OaSIS de pipeline/duties.py). Aucune requête : le rapport ne change qu'avec une nouvelle
// édition, ou de nouvelles fiches.
import edition from './report-edition.json'
import oasisDuties from './oasis-duties.json'
import { profileViews, type ProfileContent } from './occupation-profile'
import occupationProfiles from './occupation-profiles.json'
import type { ReportEdition } from './report-context'
import { buildTasksReport, type TasksReport } from './tasks-report'

/** Le rapport rédigé ; lève une erreur si une affirmation n'est plus vraie dans l'édition. */
export function getTasksReport(): TasksReport {
  return buildTasksReport(edition as ReportEdition, profileViews(
    occupationProfiles.profiles as Record<string, ProfileContent>, oasisDuties.duties as Record<string, string[]>))
}
