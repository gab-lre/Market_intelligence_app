// Le rapport « Où sont les opportunités d'automatisation » (V2), rédigé à partir de l'édition
// (report-edition.json) et des tâches OaSIS (oasis-duties.json). Chaque affirmation qualitative
// a sa vérification dans checkOpportunityClaims : si l'une est fausse, le rapport ne se construit
// pas. Fonctions pures, testées dans opportunities-report.test.mjs (imports en .ts pour node --test).

import { int, signed } from './families-text.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'
import { HIGH_SCORE, TASK_RULES, buildOpportunity, pickTasks, type PickedTask, type TaskType } from './opportunity.ts'
import { topOpportunities } from './transform.ts'
import type { OccupationScores, TopOpportunity } from './types-occupations.ts'

type Flow = 'directes' | 'partenaires' | 'tous'

/** Un métier de la vitrine dans l'édition (pipeline/report.py, showcase_block). */
export interface EditionOccupation {
  noc21_code: string; name: string; family_code: string | null
  n_postings_12m: number; n_direct_postings: number
  /** L'évolution de la part sur un an, en % (le sens de la Dynamique). */
  change_pct: number | null
  overall_score: number | null; demand_score: number | null; dynamic_score: number | null
  tension_score: number | null; automation_score: number | null; wage_change_pct: number | null
  top_sectors: { sector: string; share: number }[]
}

/** Ce que le rapport lit dans le fichier d'édition. */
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

// Le top 10 (le même que sur le tableau de bord), 2 cas par famille, 3 tâches par cas au plus
// (la fiche du métier en donne jusqu'à 5).
const TOP = 10
const CASES_PER_FAMILY = 2
const CASE_TASKS = 3
const NBSP = '\u00a0'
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

/** Les affirmations du rapport, une par vérification. */
export type OpportunityClaimId = 'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows'
  | 'top10_concentrated' | 'sector_mostly_unknown' | 'all_highly_automatable' | 'excluded_note_current'

/** Les métiers classés (avec un score général), du meilleur au moins bon, sans les codes écartés :
 *  la règle du top 10 du tableau de bord (topOpportunities), appliquée à l'édition. */
function ranking(e: ReportEdition, excluded: string[]): TopOpportunity[] {
  const label = Object.fromEntries(e.families.map(f => [f.family_code, f.label]))
  const familyByCode = Object.fromEntries(e.showcase.occupations
    .filter(o => o.family_code !== null && o.family_code in label)
    .map(o => [o.noc21_code, label[o.family_code as string]]))
  const showcase = e.showcase.occupations.map(o => ({
    noc21_code: o.noc21_code, noc21_name: o.name, scores: { overall_score: o.overall_score } as OccupationScores,
  }))
  return topOpportunities(showcase, familyByCode, excluded, Infinity)
}

/** Les familles qui comptent au moins 2 métiers du top 10, de la plus représentée à la moins
 *  représentée (à égalité, celle qui apparaît la première dans le top 10). */
function topFamilies(top: TopOpportunity[]): { label: string; n: number }[] {
  const counts = new Map<string, number>()
  for (const o of top) if (o.family_label) counts.set(o.family_label, (counts.get(o.family_label) ?? 0) + 1)
  return [...counts].map(([label, n]) => ({ label, n })).filter(f => f.n >= 2).sort((a, b) => b.n - a.n)
}

/** La part des offres des métiers suivis dont le secteur est connu : les offres directes. */
const knownSectorShare = (e: ReportEdition) =>
  e.showcase.occupations.reduce((sum, o) => sum + o.n_direct_postings, 0)
  / e.showcase.occupations.reduce((sum, o) => sum + o.n_postings_12m, 0)

/** Le nombre d'offres qu'une note de lecture cite (« de ses 3 241 offres »), ou null. */
function notedPostings(note: string): number | null {
  const match = note.match(/de ses ([\d\s]+) offres/)
  return match ? Number(match[1].replace(/\s/g, '')) : null
}

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkOpportunityClaims(e: ReportEdition): OpportunityClaimId[] {
  const t = e.trend
  const falls = (name: Flow) => {
    const f = t.flows.find(x => x.flow === name)
    return f !== undefined && f.end_share < f.start_share
  }
  const excluded = Object.keys(EXCLUDED_OPPORTUNITIES)
  const ranked = ranking(e, excluded)
  const top = ranked.slice(0, TOP)
  const occupation = (code: string) => e.showcase.occupations.find(o => o.noc21_code === code)

  const holds: Record<OpportunityClaimId, boolean> = {
    // Contexte : la part des automatisables baisse, celle du groupe de comparaison monte.
    gap_opposite: t.automatable_change_pct < 0 && t.control_change_pct > 0,
    // Contexte : « recule (presque) chaque mois » (au plus une hausse).
    declines_most_months: t.compared_months > 0 && t.declining_months >= t.compared_months - 1,
    // Contexte et L'essentiel : « dans les 2 sources d'offres ».
    lower_in_both_flows: falls('directes') && falls('partenaires'),
    // L'essentiel : les familles citées (au moins 2 métiers chacune) font la majorité du top 10.
    top10_concentrated: topFamilies(top).reduce((sum, f) => sum + f.n, 0) > top.length / 2,
    // L'essentiel : « le secteur n'est connu que pour X % des offres » : une minorité.
    sector_mostly_unknown: knownSectorShare(e) < 0.5,
    // Les cas : « tous ces métiers comptent parmi les plus faciles à automatiser ».
    all_highly_automatable: ranked.every(o => (occupation(o.noc21_code)?.automation_score ?? 0) >= HIGH_SCORE),
    // L'encadré : la note d'un métier écarté cite le nombre d'offres de cette édition.
    excluded_note_current: excluded.every(code => {
      const o = occupation(code)
      return o === undefined || notedPostings(OCCUPATION_NOTES[code] ?? '') === o.n_postings_12m
    }),
  }
  return (Object.keys(holds) as OpportunityClaimId[]).filter(id => !holds[id])
}

// --- Le texte ---------------------------------------------------------------------------------

/** Un cas : un métier, son signal, ses tâches répétitives et sa piste. */
export interface ReportCase {
  code: string
  /** Avec un astérisque si le métier a une note de lecture (notes.ts). */
  name: string
  score: number; why: string; tasks: { text: string; label: string }[]; solution: string
}

/** Ce que la page affiche : tout est déjà rédigé et formaté, sauf le score (formatScore). */
export interface OpportunitiesReport {
  title: string; subtitle: string
  /** 4 lignes. */
  essentials: string[]
  context: string; casesIntro: string
  /** Les familles, de celle du meilleur cas à celle du moins bon. */
  families: { label: string; cases: ReportCase[] }[]
  /** Les métiers écartés (EXCLUDED_OPPORTUNITIES) : l'encadré « Un code à vérifier ». */
  excluded: { code: string; name: string; text: string }[]
  notSaid: string[]; footnotes: string[]
}

/** « a », « a et b », « a, b et c ». */
const joinFr = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`

/** Les tâches d'un cas : celles qui mènent à la piste d'abord, puis les autres, remises dans
 *  l'ordre d'OaSIS. */
function caseTasks(tasks: PickedTask[], type: TaskType): PickedTask[] {
  const kept = [...tasks.filter(t => t.type === type), ...tasks.filter(t => t.type !== type)].slice(0, CASE_TASKS)
  return tasks.filter(t => kept.includes(t))
}

/** Les types de tâches les plus fréquents chez ces métiers : les 2 premiers, et ceux à égalité
 *  avec le 2ᵉ. Un métier compte une fois par type. */
function frequentTypes(codes: string[], duties: Record<string, string[]>): { label: string; n: number }[] {
  const counts = new Map<TaskType, number>()
  for (const code of codes) {
    for (const type of new Set(pickTasks(duties[code] ?? []).map(t => t.type))) counts.set(type, (counts.get(type) ?? 0) + 1)
  }
  const sorted = TASK_RULES.filter(r => counts.has(r.type)).map(r => ({ label: r.label, n: counts.get(r.type)! }))
    .sort((a, b) => b.n - a.n)
  return sorted.filter(t => sorted.length < 2 || t.n >= sorted[1].n)
}

/** Le rapport complet. Lève une erreur si une affirmation n'est plus vraie dans cette édition. */
export function buildOpportunitiesReport(e: ReportEdition, duties: Record<string, string[]>): OpportunitiesReport {
  const failing = checkOpportunityClaims(e)
  if (failing.length > 0) throw new Error(`Affirmations fausses dans l'édition : ${failing.join(', ')}`)

  const t = e.trend
  const n = e.showcase.n_occupations
  const occupation = new Map(e.showcase.occupations.map(o => [o.noc21_code, o]))
  const excludedCodes = Object.keys(EXCLUDED_OPPORTUNITIES)
  const ranked = ranking(e, excludedCodes)
  const top = ranked.slice(0, TOP)
  const every = t.declining_months === t.compared_months ? 'chaque mois' : 'presque chaque mois'

  // Les cas documentés (notes.ts) portent un astérisque, expliqué en bas de page.
  let starred = false
  const name = (code: string, label: string) => {
    if (!(code in OCCUPATION_NOTES)) return label
    starred = true
    return `${label}*`
  }

  // L'essentiel
  const families = topFamilies(top)
  const types = frequentTypes(top.map(o => o.noc21_code), duties)
  const typeList = types.map((type, i) => `« ${type.label} » (${i === 0 ? `chez ${type.n} d'entre eux` : type.n})`)
  const essentials = [
    `${families.reduce((sum, f) => sum + f.n, 0)} des ${top.length} premières opportunités de cette édition (au ` +
      'score général, hors code à vérifier) se trouvent dans ' +
      `${families.length} famille${families.length > 1 ? 's' : ''} : ` +
      `${joinFr(families.map(f => `${f.label} (${f.n})`))}.`,
    types.length === 0 ? 'La règle ne repère aucune tâche répétitive chez ces métiers.'
      : `Chez ces ${top.length} métiers, les tâches répétitives qui reviennent le plus sont du type ${joinFr(typeList)}.`,
    `Le secteur d'activité n'est connu que pour ${Math.round(knownSectorShare(e) * 100)} % des offres des ${n} ` +
      'métiers suivis, celles que les employeurs publient directement : les cas sont donc rangés par famille ' +
      'de métiers, et chaque fiche donne le secteur quand il est connu.',
    'Contexte : la part des offres qui visent les métiers de bureau les plus automatisables recule depuis ' +
      `${monthLabel(t.since_month)} ; un recul n'est pas une preuve d'automatisation.`,
  ]

  // Le contexte
  const first = t.yearly[0]
  const last = t.yearly[t.yearly.length - 1]
  const context = `Les ${n} métiers suivis par l'app font partie des métiers de bureau du quart le plus ` +
    `automatisable. De ${first.year} à ${last.year} (de janvier à ${monthLabel(e.edition.last_month).split(' ')[0]} ` +
    `de chaque année), la part des offres qui visent ces métiers de bureau a baissé de ` +
    `${signed(t.automatable_change_pct).slice(1)}, quand celle de métiers peu automatisables, de mêmes niveaux ` +
    `de formation et d'expérience, a augmenté de ${signed(t.control_change_pct).slice(1)}. Depuis ` +
    `${monthLabel(t.since_month)}, elle recule ${every}. Elle est aussi plus basse ${period(t.end_months)} ` +
    `que ${period(t.start_months)} dans les 2 sources d'offres : celles que publient les employeurs et celles ` +
    "des sites partenaires. Ce recul n'est pas une preuve d'automatisation : aucune " +
    "période d'avant ChatGPT ne permet de comparer, et d'autres causes restent possibles, comme un " +
    'ralentissement propre à ces secteurs.'

  // Les cas : par famille, les 2 métiers classés au meilleur score qui ont une tâche répétitive
  const byFamily = new Map<string, ReportCase[]>()
  for (const r of ranked) {
    const o = occupation.get(r.noc21_code)!
    const cases = byFamily.get(r.family_label ?? '') ?? []
    if (!r.family_label || cases.length >= CASES_PER_FAMILY) continue
    const opportunity = buildOpportunity({
      ...o, automation_score: null,  // commune à tous les cas : dite une fois, dans casesIntro
      dynamic_change_pct: o.change_pct, familyLabel: r.family_label, nDirect: o.n_direct_postings,
      n12m: o.n_postings_12m, sectors: [], duties: duties[o.noc21_code] ?? null,
    })
    if (opportunity.solution === null) continue
    const tasks = caseTasks(opportunity.tasks, opportunity.solution.type).map(({ text, label }) => ({ text, label }))
    byFamily.set(r.family_label, [...cases, { code: o.noc21_code, name: name(o.noc21_code, o.name),
      score: r.overall_score, why: opportunity.why, tasks, solution: opportunity.solution.text }])
  }

  // L'encadré : les métiers écartés, avec leur rang et leur note de lecture
  const all = ranking(e, [])
  const excluded = excludedCodes.filter(code => occupation.has(code)).map(code => {
    const o = occupation.get(code)!
    const rank = all.findIndex(r => r.noc21_code === code) + 1
    const position = rank === 0 ? "n'est pas classé" : `est ${rank === 1 ? '1er' : `${rank}e`} au score général`
    return { code, name: o.name, text: `${o.name} (${code}) ${position}. ${OCCUPATION_NOTES[code]} Une règle ` +
      "d'affichage : ses scores ne changent pas, et sa fiche explique le cas." }
  })

  const notSaid = [
    'Ce que vaut une piste : elle ne tient compte ni des coûts, ni des outils déjà en place, ni de la ' +
      'faisabilité. C’est un point de départ, à valider avec l’employeur.',
    'Les tâches d’un poste précis : OaSIS décrit le métier type, pas chaque emploi.',
    'La cause : aucune période d’avant ChatGPT ne permet de comparer. Le rapport décrit des signaux, pas des causes.',
    'Le nombre de candidats : les offres mesurent la demande des employeurs, pas la rareté des profils ni une pénurie.',
    'La hausse réelle des salaires : les salaires affichés incluent l’inflation.',
    'Qui recrute : les données ne donnent ni le nom ni la taille des employeurs.',
    'L’effet des règles sur les travailleurs étrangers temporaires, modifiées en 2024, qui peut peser sur certains métiers.',
  ]

  const footnotes = [
    ...(starred ? ['* Chiffre à nuancer, expliqué sur la fiche du métier.'] : []),
    'Score : le score général de l’app, de 0 à 100, qui combine 4 rangs parmi les métiers notés ; ce n’est ' +
      'pas une probabilité d’automatisation.',
    'Tâches : OaSIS 2025 v1.0, Fonctions principales (EDSC), citées telles quelles. Un cas en montre 3 au plus, ' +
      'repérées comme répétitives par la règle de l’app (page Méthode) et coupées après 2 lignes ; la fiche du ' +
      'métier les donne en entier, jusqu’à 5.',
    'Familles, métiers suivis et métiers classés : voir la page Méthode.',
  ]

  // En français, « % » et « : » ne se séparent pas de ce qui précède : une espace insécable.
  const keep = (text: string) => text.replace(/ ([%:])/g, `${NBSP}$1`)
  return {
    title: "Où sont les opportunités d'automatisation",
    subtitle: keep(`Édition de ${e.edition.label.toLowerCase()} · offres du Guichet-Emplois, de ` +
      `${monthLabel(e.edition.first_month)} à ${monthLabel(e.edition.last_month)} · ` +
      `${int(e.edition.n_postings_unique)} offres uniques`),
    essentials: essentials.map(keep),
    context: keep(context),
    casesIntro: keep(`Par famille, les ${CASES_PER_FAMILY} métiers classés au meilleur score qui ont au moins une ` +
      'tâche répétitive repérée. Tous ces métiers comptent parmi les plus faciles à automatiser : le « pourquoi » ' +
      'ne retient que ce qui les distingue.'),
    families: [...byFamily].map(([label, cases]) => ({ label, cases })),
    excluded: excluded.map(x => ({ ...x, text: keep(x.text) })),
    notSaid: notSaid.map(keep),
    footnotes: footnotes.map(keep),
  }
}
