// Le rapport « insights » (étape 11d) : une édition figée, lue dans le fichier écrit par
// pipeline/report.py. Aucune requête : le rapport ne change qu'avec une nouvelle édition.
import edition from './report-edition.json'
import { buildReport, type Edition, type InsightsReport } from './report-text'

/** Le rapport rédigé ; lève une erreur si une affirmation n'est plus vraie dans l'édition. */
export function getInsightsReport(): InsightsReport {
  return buildReport(edition as Edition)
}
