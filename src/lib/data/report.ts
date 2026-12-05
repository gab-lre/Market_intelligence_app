// Le rapport « Où sont les opportunités d'automatisation » (V2) : une édition figée, lue dans le
// fichier écrit par pipeline/report.py, et les tâches OaSIS écrites par pipeline/duties.py.
// Aucune requête : le rapport ne change qu'avec une nouvelle édition.
import edition from './report-edition.json'
import oasisDuties from './oasis-duties.json'
import { buildOpportunitiesReport, type OpportunitiesReport } from './opportunities-report'
import type { ReportEdition } from './report-context'

/** Le rapport rédigé ; lève une erreur si une affirmation n'est plus vraie dans l'édition. */
export function getOpportunitiesReport(): OpportunitiesReport {
  return buildOpportunitiesReport(edition as ReportEdition, oasisDuties.duties)
}
