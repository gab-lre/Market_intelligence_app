// Les données du tableau de bord du MVP (étape 11l), un bloc par question de l'app : 3 KPI et le
// constat (groupe automatisable contre témoin), le graphique Demande × évolution des métiers,
// les 5 tâches les plus demandées (getTasks, la page Tâches) et le résumé des interventions des fiches.

import { summarizeInterventions, toDemandPoints } from './dashboard'
import { EXCLUDED_OPPORTUNITIES } from './notes'
import type { ProfileContent } from './occupation-profile'
import occupationProfiles from './occupation-profiles.json'
import { getOccupations, getPublication } from './occupations'
import { selectRows } from './supabase'
import { topTasks } from './tasks'
import { getTasks } from './tasks-data'
import { toGroupComparison } from './transform'
import type { GroupShareYearly, Overview } from './types-occupations'

export async function getOverview(): Promise<Overview> {
  const [{ publication }, showcase, yearly, { ranking }] = await Promise.all([
    getPublication(),
    getOccupations(),
    selectRows<GroupShareYearly>('mi_group_shares_yearly', { version: 'eq.unique', order: 'year' }),
    getTasks(),
  ])

  const comparison = toGroupComparison(yearly)
  const withDynamic = showcase.filter(o => o.dynamic_change_pct !== null)
  const series = comparison.series
  return {
    publication,
    kpis: {
      n_showcase: showcase.length,
      n_rising: withDynamic.filter(o => (o.dynamic_change_pct as number) > 0).length,
      n_with_dynamic: withDynamic.length,
    },
    demand: toDemandPoints(showcase, EXCLUDED_OPPORTUNITIES),
    tasks: { top: topTasks(ranking.tasks), n_tasks: ranking.tasks.length },
    interventions: summarizeInterventions(showcase,
      occupationProfiles.profiles as Record<string, ProfileContent>, EXCLUDED_OPPORTUNITIES),
    finding: {
      automatable_change_pct: comparison.automatableChangePct,
      control_change_pct: comparison.controlChangePct,
      first_year: series[0]?.year ?? null,
      last_year: series[series.length - 1]?.year ?? null,
    },
  }
}
