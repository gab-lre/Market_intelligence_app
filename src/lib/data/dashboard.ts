// Les blocs du tableau de bord (étape 11l), un par question de l'app : les points du graphique
// Demande × évolution (question 1) et le résumé des interventions des fiches (question 3).
// Fonctions pures, testées dans dashboard.test.mjs.

import type { ProfileContent } from './occupation-profile.ts'
import type { Approach } from './tasks.ts'

/** Un métier du graphique : ses offres des 12 derniers mois et l'évolution de sa part sur un an (%). */
export interface DemandPoint { code: string; name: string; postings: number; changePct: number }

export interface DemandChartData { points: DemandPoint[]; medianPostings: number | null }

interface ShowcaseOccupation {
  noc21_code: string
  noc21_name: string
  scores: { n_postings_12m: number | null }
  dynamic_change_pct: number | null
}

/** La médiane d'une liste de nombres ; null si elle est vide. */
function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Les points du graphique et la médiane de leurs offres (la ligne qui sépare les « gros » métiers des
 *  autres). Un métier écarté (EXCLUDED_OPPORTUNITIES), sans offres ou sans évolution (pas de Dynamique)
 *  n'est pas placé. */
export function toDemandPoints(
  showcase: ShowcaseOccupation[], excluded: Record<string, string>,
): DemandChartData {
  const points = showcase.filter(o =>
    !(o.noc21_code in excluded) && (o.scores.n_postings_12m ?? 0) > 0 && o.dynamic_change_pct !== null,
  ).map(o => ({
    code: o.noc21_code, name: o.noc21_name,
    postings: o.scores.n_postings_12m as number, changePct: o.dynamic_change_pct as number,
  }))
  return { points, medianPostings: median(points.map(p => p.postings)) }
}

const APPROACH_ORDER: Approach[] = ['outil', 'processus', 'assistant']

/** Une intervention montrée en exemple, avec son métier et le nom de la tâche visée. */
export interface InterventionExample {
  code: string; name: string; title: string; approach: Approach; taskName: string; how: string; human: string
}

export interface InterventionsSummary {
  nProfiles: number
  nInterventions: number
  byApproach: { approach: Approach; count: number }[]
  example: InterventionExample | null
}

/** L'exemple du tableau de bord, choisi par Gabriel et Claude (10 décembre 2026) : un métier très
 *  demandé (adjoints administratifs), une tâche que toute entreprise connaît (le courrier) et une
 *  intervention concrète où l'humain garde les cas délicats. Un test vérifie qu'il est dans les fiches. */
export const DASHBOARD_EXAMPLE = { code: '13110', title: 'Tri des courriels' }

/** Les interventions des fiches des métiers de la liste (hors métiers écartés), comptées par approche,
 *  et l'exemple choisi (null s'il n'est plus dans les fiches de la liste). */
export function summarizeInterventions(
  showcase: Pick<ShowcaseOccupation, 'noc21_code' | 'noc21_name'>[],
  profiles: Record<string, ProfileContent>, excluded: Record<string, string>,
  chosen: { code: string; title: string } = DASHBOARD_EXAMPLE,
): InterventionsSummary {
  const withProfile = showcase.filter(o => !(o.noc21_code in excluded) && profiles[o.noc21_code])
  const all = withProfile.flatMap(o => profiles[o.noc21_code].interventions)
  const occupation = withProfile.find(o => o.noc21_code === chosen.code)
  const p = occupation ? profiles[occupation.noc21_code] : undefined
  const i = p?.interventions.find(x => x.title === chosen.title)
  const example: InterventionExample | null = occupation && p && i ? {
    code: occupation.noc21_code, name: occupation.noc21_name, title: i.title, approach: i.approach,
    taskName: p.tasks[i.task - 1]?.name ?? '', how: i.how, human: i.human,
  } : null
  return {
    nProfiles: withProfile.length,
    nInterventions: all.length,
    byApproach: APPROACH_ORDER.map(approach => ({ approach, count: all.filter(i => i.approach === approach).length })),
    example,
  }
}
