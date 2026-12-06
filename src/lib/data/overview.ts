// Les données du tableau de bord du MVP (étape 11b) : KPI, familles et leurs phrases,
// métiers qui montent et reculent le plus, et le constat (groupe automatisable contre témoin).

import { describeFamily } from './families-text'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes'
import { getOccupations, getPublication } from './occupations'
import { selectRows } from './supabase'
import { toGroupComparison, toIndexSeries, toTaskFamilies, topMovers, topOpportunities } from './transform'
import type { GroupShareYearly, OccupationFamilyRow, Overview, TaskFamilyRow } from './types-occupations'

export async function getOverview(): Promise<Overview> {
  const [{ publication }, showcase, familyRows, members, yearly] = await Promise.all([
    getPublication(),
    getOccupations(),
    selectRows<TaskFamilyRow>('mi_task_families'),
    selectRows<OccupationFamilyRow>('mi_occupation_families', {}, 'mi_occupations'),
    selectRows<GroupShareYearly>('mi_group_shares_yearly', { version: 'eq.unique', order: 'year' }),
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

  // Le top 10 des opportunités (V2) : chaque métier avec le libellé de sa famille
  const labelByFamily = new Map(familyRows.map(f => [f.family_code, f.family_label]))
  const familyByCode = Object.fromEntries(
    members.map(m => [m.noc21_code, labelByFamily.get(m.family_code) ?? '']).filter(([, label]) => label))
  const excludedCodes = Object.keys(EXCLUDED_OPPORTUNITIES)

  const withDynamic = showcase.filter(o => o.dynamic_change_pct !== null)
  const series = comparison.series
  return {
    publication,
    kpis: {
      n_showcase: showcase.length,
      n_rising: withDynamic.filter(o => (o.dynamic_change_pct as number) > 0).length,
      n_with_dynamic: withDynamic.length,
      n_falling: withDynamic.filter(o => (o.dynamic_change_pct as number) < 0).length,
      automatable_share: series[series.length - 1]?.automatable ?? null,
    },
    families,
    movers: topMovers(showcase, Object.keys(OCCUPATION_NOTES), 5),
    opportunities: {
      top: topOpportunities(showcase, familyByCode, excludedCodes, 10),
      n_ranked: showcase.filter(o => o.scores.overall_score !== null).length,
      excluded: showcase.filter(o => excludedCodes.includes(o.noc21_code))
        .map(o => ({ noc21_code: o.noc21_code, name: o.noc21_name })),
    },
    indexSeries: toIndexSeries(series),
    finding: {
      automatable_change_pct: comparison.automatableChangePct,
      control_change_pct: comparison.controlChangePct,
      first_year: series[0]?.year ?? null,
      last_year: series[series.length - 1]?.year ?? null,
    },
  }
}
