// Ce que les rapports lisent dans l'édition figée (report-edition.json, écrite par pipeline/report.py)
// et ce qu'ils rédigent de la même façon : les mois en clair, le paragraphe de contexte sur le recul
// et ses 3 vérifications, la part des offres dont le secteur est connu, la note d'un métier écarté.
// Fonctions pures, testées avec les rapports (imports en .ts pour node --test).

import { signed } from './families-text.ts'

export type Flow = 'directes' | 'partenaires' | 'tous'

/** Un métier de la vitrine dans l'édition (pipeline/report.py, showcase_block). */
export interface EditionOccupation {
  noc21_code: string; name: string; family_code: string | null
  n_postings_12m: number; n_direct_postings: number
  /** Les offres des mêmes 3 mois, un an plus tôt (le poids de sa Dynamique). */
  n_postings_prev_3m: number | null
  /** L'évolution de la part sur un an, en % (le sens de la Dynamique). */
  change_pct: number | null
  overall_score: number | null; demand_score: number | null; dynamic_score: number | null
  tension_score: number | null; automation_score: number | null; wage_change_pct: number | null
  top_sectors: { sector: string; share: number }[]
}

/** Ce que les rapports lisent dans le fichier d'édition. */
export interface ReportEdition {
  edition: { label: string; first_month: string; last_month: string; n_postings_unique: number }
  trend: {
    yearly: { year: number; automatable_share: number; control_share: number }[]
    automatable_change_pct: number; control_change_pct: number
    since_month: string; compared_months: number; declining_months: number
    /** Les 3 mois du début et de la fin de la période où l'on compare les 2 flux. */
    start_months: string[]; end_months: string[]
    flows: { flow: Flow; start_share: number; end_share: number }[]
  }
  showcase: { n_occupations: number; occupations: EditionOccupation[] }
  families: { family_code: string; label: string }[]
}

const NBSP = ' '
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre']

/** « 2026-10 » → « octobre 2026 ». */
export function monthLabel(month: string): string {
  const [year, m] = month.split('-')
  return `${MONTHS[Number(m) - 1]} ${year}`
}

/** (« 2026-07 », « 2026-08 », « 2026-09 ») → « de juillet à septembre 2026 ». */
function period(months: string[]): string {
  const [first, last] = [monthLabel(months[0]), monthLabel(months[months.length - 1])]
  const sameYear = months[0].slice(0, 4) === months[months.length - 1].slice(0, 4)
  return `de ${sameYear ? first.split(' ')[0] : first} à ${last}`
}

/** « a », « a et b », « a, b et c ». */
export const joinFr = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`

/** En français, « % », « : » et « » » ne se séparent pas de ce qui précède, ni « « » de ce qui suit :
 *  une espace insécable. */
export const keep = (text: string) => text.replace(/ ([%:»])/g, `${NBSP}$1`).replace(/« /g, `«${NBSP}`)

/** La part des offres de ces métiers dont le secteur est connu : les offres directes. */
export const knownSectorShare = (occupations: Pick<EditionOccupation, 'n_direct_postings' | 'n_postings_12m'>[]) =>
  occupations.reduce((sum, o) => sum + o.n_direct_postings, 0)
  / occupations.reduce((sum, o) => sum + o.n_postings_12m, 0)

/** Le nombre d'offres qu'une note de lecture cite (« de ses 3 241 offres »), ou null. */
export function notedPostings(note: string): number | null {
  const match = note.match(/de ses ([\d\s]+) offres/)
  return match ? Number(match[1].replace(/\s/g, '')) : null
}

/** Les 3 affirmations du paragraphe de contexte, vraies ou fausses dans cette édition. */
export function contextClaims(e: ReportEdition): Record<'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows', boolean> {
  const t = e.trend
  const falls = (name: Flow) => {
    const f = t.flows.find(x => x.flow === name)
    return f !== undefined && f.end_share < f.start_share
  }
  return {
    // La part des automatisables baisse, celle du groupe de comparaison monte.
    gap_opposite: t.automatable_change_pct < 0 && t.control_change_pct > 0,
    // « recule (presque) chaque mois » (au plus une hausse).
    declines_most_months: t.compared_months > 0 && t.declining_months >= t.compared_months - 1,
    // « dans les 2 sources d'offres ».
    lower_in_both_flows: falls('directes') && falls('partenaires'),
  }
}

/** Le paragraphe de contexte : le recul de la part des métiers suivis, et sa limite. */
export function describeContext(e: ReportEdition): string {
  const t = e.trend
  const first = t.yearly[0]
  const last = t.yearly[t.yearly.length - 1]
  const every = t.declining_months === t.compared_months ? 'chaque mois' : 'presque chaque mois'
  return `Les ${e.showcase.n_occupations} métiers suivis par l'app font partie des métiers de bureau du quart le plus ` +
    `automatisable. De ${first.year} à ${last.year} (de janvier à ${monthLabel(e.edition.last_month).split(' ')[0]} ` +
    `de chaque année), la part des offres qui visent ces métiers de bureau a baissé de ` +
    `${signed(t.automatable_change_pct).slice(1)}, quand celle de métiers peu automatisables, de mêmes niveaux ` +
    `de formation et d'expérience, a augmenté de ${signed(t.control_change_pct).slice(1)}. Depuis ` +
    `${monthLabel(t.since_month)}, elle recule ${every}. Elle est aussi plus basse ${period(t.end_months)} ` +
    `que ${period(t.start_months)} dans les 2 sources d'offres : celles que publient les employeurs et celles ` +
    "des sites partenaires. Ce recul n'est pas une preuve d'automatisation : aucune " +
    "période d'avant ChatGPT ne permet de comparer, et d'autres causes restent possibles, comme un " +
    'ralentissement propre à ces secteurs.'
}

/** Le sous-titre d'un rapport : l'édition, sa période et son nombre d'offres uniques. */
export function editionSubtitle(e: ReportEdition, int: (n: number) => string): string {
  return keep(`Édition de ${e.edition.label.toLowerCase()} · offres du Guichet-Emplois, de ` +
    `${monthLabel(e.edition.first_month)} à ${monthLabel(e.edition.last_month)} · ` +
    `${int(e.edition.n_postings_unique)} offres uniques`)
}
