// Le rapport « insights » (étape 11d) : les phrases sont rédigées à partir du fichier
// d'édition (src/lib/data/report-edition.json, écrit par pipeline/report.py), et chaque
// affirmation qualitative d'un titre (« 8 familles sur 8 », « presque chaque mois »…) a sa
// vérification dans checkClaims. Fonctions pures, testées dans report-text.test.mjs.
// Pas d'import en « @/ » : node --test charge ce fichier tel quel, comme families-text.ts.

/** Le fichier d'édition (voir le plan : docs/superpowers/plans/2026-12-03-rapport-insights.md). */
export interface Edition {
  edition: { edition_month: string; label: string; first_month: string; last_month: string; n_postings_unique: number }
  trend: {
    yearly: { year: number; automatable_share: number; control_share: number }[]
    automatable_change_pct: number
    control_change_pct: number
    monthly: { month: string; flow: Flow; automatable_share: number; n_postings: number }[]
    since_month: string
    compared_months: number
    declining_months: number
    anomaly_months: string[]
    start_months: string[]
    end_months: string[]
    flows: { flow: Flow; start_share: number; end_share: number }[]
    partner_postings_start: number
    partner_postings_end: number
  }
  showcase: {
    n_occupations: number; n_ranked: number; n_rising: number; n_falling: number
    wage_change_median_pct: number | null
    occupations: { noc21_code: string; name: string; n_postings_12m: number; change_pct: number | null }[]
  }
  families: {
    family_code: string; label: string; n_occupations: number; n_postings_12m: number
    showcase_share: number; change_pct: number | null; n_rising: number; n_falling: number
    top_provinces: { province: string; share: number }[]
    top_titles: string[]
    wage_median: number | null; n_wages: number
  }[]
  dose: { sample: 'all' | 'without_category_1'; n_occupations: number; change_per_10_points: number; t_stat: number }[]
}

export type Flow = 'directes' | 'partenaires' | 'tous'

/** Un métier compte comme « de gros volume » à partir de ce nombre d'offres sur 12 mois. */
export const HIGH_VOLUME = 1000

/** Les affirmations des titres du rapport, une par vérification. */
export type ClaimId = 'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows'
  | 'most_falling' | 'few_rising' | 'dose_modest'

/** Seuil de significativité au risque de 5 % (|t| > 1,96). */
const T_SIGNIFICANT = 1.96

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkClaims(e: Edition): ClaimId[] {
  const flow = (name: Flow) => e.trend.flows.find(f => f.flow === name)
  const falls = (name: Flow) => {
    const f = flow(name)
    return f !== undefined && f.end_share < f.start_share
  }
  const dose = (sample: Edition['dose'][number]['sample']) => e.dose.find(d => d.sample === sample)
  const all = dose('all')
  const withoutCat1 = dose('without_category_1')
  const s = e.showcase

  const holds: Record<ClaimId, boolean> = {
    // Titre et insight 1 : la part des automatisables baisse, celle du témoin monte.
    gap_opposite: e.trend.automatable_change_pct < 0 && e.trend.control_change_pct > 0,
    // Insight 2 : « recule presque chaque mois » (au plus une hausse).
    declines_most_months: e.trend.compared_months > 0 && e.trend.declining_months >= e.trend.compared_months - 1,
    // Insight 2 : plus bas qu'au début de 2025 dans les 2 flux.
    lower_in_both_flows: falls('directes') && falls('partenaires'),
    // Insight 3 : toutes les familles reculent, et au moins 3 métiers classés sur 4.
    most_falling: e.families.length > 0
      && e.families.every(f => f.change_pct !== null && f.change_pct < 0)
      && s.n_falling >= 0.75 * s.n_ranked,
    // Insight 4 : « quelques métiers résistent » : au moins 1, au plus le quart.
    few_rising: s.n_rising >= 1 && s.n_rising <= s.n_ranked / 4,
    // Insight 5 : « réel mais modeste » : significatif sur tous les métiers notés, plus hors catégorie 1.
    dose_modest: all !== undefined && withoutCat1 !== undefined
      && all.t_stat <= -T_SIGNIFICANT && Math.abs(withoutCat1.t_stat) < T_SIGNIFICANT,
  }
  return (Object.keys(holds) as ClaimId[]).filter(id => !holds[id])
}
