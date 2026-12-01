// Les données du tableau de bord du MVP (étape 11b) : KPI, familles et leurs phrases,
// comparaison avec le groupe témoin et derniers chargements. Une seule fonction, getOverview().

import { describeFamily, overviewHeadline } from './families-text'
import { getOccupations, getPublication } from './occupations'
import { selectRows } from './supabase'
import { toGroupComparison, toTaskFamilies } from './transform'
import type {
  GroupShareMonthly, GroupShareYearly, OccupationFamilyRow, Overview, TaskFamilyRow,
} from './types-occupations'

export async function getOverview(): Promise<Overview> {
  const [{ publication, loadRuns }, showcase, familyRows, members, yearly, monthly] = await Promise.all([
    getPublication(),
    getOccupations(),
    selectRows<TaskFamilyRow>('mi_task_families'),
    selectRows<OccupationFamilyRow>('mi_occupation_families', {}, 'mi_occupations'),
    selectRows<GroupShareYearly>('mi_group_shares_yearly', { version: 'eq.unique', order: 'year' }),
    selectRows<GroupShareMonthly>('mi_group_shares_monthly', { flow: 'eq.tous', order: 'month' }),
  ])

  const comparison = toGroupComparison(yearly)
  const showcaseTotal = familyRows.reduce((sum, f) => sum + f.n_postings_12m, 0)
  const changeByCode = new Map(showcase.map(o => [o.noc21_code, o.dynamic_change_pct]))

  const families = toTaskFamilies(familyRows, members).map(f => {
    // Les métiers en hausse de la famille, du plus fort au plus faible
    const risers = f.occupations
      .map(o => ({ name: o.noc21_name, change_pct: changeByCode.get(o.noc21_code) ?? null }))
      .filter((o): o is { name: string; change_pct: number } => o.change_pct !== null && o.change_pct > 0)
      .sort((a, b) => b.change_pct - a.change_pct)
    const showcase_share = showcaseTotal > 0 ? f.n_postings_12m / showcaseTotal : 0
    const sentences = describeFamily({
      ...f, risers, showcase_share, activities: [f.activity_1, f.activity_2, f.activity_3],
    })
    return { ...f, showcase_share, sentences }
  })

  const withDynamic = showcase.filter(o => o.dynamic_change_pct !== null)
  const last = comparison.series[comparison.series.length - 1]
  return {
    publication,
    recentLoads: loadRuns.slice(0, 5),
    kpis: {
      n_showcase: showcase.length,
      n_ranked: showcase.filter(o => o.scores.overall_score !== null).length,
      n_rising: withDynamic.filter(o => (o.dynamic_change_pct as number) > 0).length,
      n_with_dynamic: withDynamic.length,
      automatable_share: last?.automatable ?? null,
      automatable_year: last?.year ?? null,
      first_year: comparison.series[0]?.year ?? null,
      automatable_change_pct: comparison.automatableChangePct,
    },
    families,
    headline: overviewHeadline(families, {
      ...comparison, firstYear: comparison.series[0]?.year, lastYear: last?.year,
    }),
    monthlyShares: monthly,
  }
}
