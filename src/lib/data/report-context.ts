// Ce que les rapports lisent dans l'édition figée (report-edition.json, écrite par pipeline/report.py)
// et ce qu'ils rédigent de la même façon : les mois en clair, la part des offres dont le secteur est
// connu, le sous-titre de l'édition.
// Fonctions pures, testées avec les rapports (imports en .ts pour node --test).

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

/** Le sous-titre d'un rapport : l'édition, sa période et son nombre d'offres uniques. */
export function editionSubtitle(e: ReportEdition, int: (n: number) => string): string {
  return keep(`Édition de ${e.edition.label.toLowerCase()} · offres du Guichet-Emplois, de ` +
    `${monthLabel(e.edition.first_month)} à ${monthLabel(e.edition.last_month)} · ` +
    `${int(e.edition.n_postings_unique)} offres uniques`)
}
