// Le rapport « Où sont les opportunités d'automatisation » (V2), rédigé à partir de l'édition
// (report-edition.json) et des tâches OaSIS (oasis-duties.json). Chaque affirmation qualitative
// a sa vérification dans checkOpportunityClaims : si l'une est fausse, le rapport ne se construit
// pas. Fonctions pures, testées dans opportunities-report.test.mjs (imports en .ts pour node --test).

import { int } from './families-text.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'
import { HIGH_SCORE, TASK_RULES, buildOpportunity, pickTasks, type PickedTask, type TaskType } from './opportunity.ts'
import {
  contextClaims, describeContext, editionSubtitle, joinFr, keep, knownSectorShare, monthLabel, notedPostings,
  type ReportEdition,
} from './report-context.ts'
import { topOpportunities } from './transform.ts'
import type { OccupationScores, TopOpportunity } from './types-occupations.ts'

// Le top 10 (le même que sur le tableau de bord), 2 cas par famille, 3 tâches par cas au plus
// (la fiche du métier en donne jusqu'à 5).
const TOP = 10
const CASES_PER_FAMILY = 2
const CASE_TASKS = 3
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

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkOpportunityClaims(e: ReportEdition): OpportunityClaimId[] {
  const excluded = Object.keys(EXCLUDED_OPPORTUNITIES)
  const ranked = ranking(e, excluded)
  const top = ranked.slice(0, TOP)
  const occupation = (code: string) => e.showcase.occupations.find(o => o.noc21_code === code)

  const holds: Record<OpportunityClaimId, boolean> = {
    // Le contexte (report-context.ts)
    ...contextClaims(e),
    // L'essentiel : les familles citées (au moins 2 métiers chacune) font la majorité du top 10.
    top10_concentrated: topFamilies(top).reduce((sum, f) => sum + f.n, 0) > top.length / 2,
    // L'essentiel : « le secteur n'est connu que pour X % des offres » : une minorité.
    sector_mostly_unknown: knownSectorShare(e.showcase.occupations) < 0.5,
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
    `Le secteur d'activité n'est connu que pour ${Math.round(knownSectorShare(e.showcase.occupations) * 100)} % des offres des ${n} ` +
      'métiers suivis, celles que les employeurs publient directement : les cas sont donc rangés par famille ' +
      'de métiers, et chaque fiche donne le secteur quand il est connu.',
    'Contexte : la part des offres qui visent les métiers de bureau les plus automatisables recule depuis ' +
      `${monthLabel(t.since_month)} ; un recul n'est pas une preuve d'automatisation.`,
  ]

  const context = describeContext(e)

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

  return {
    title: "Où sont les opportunités d'automatisation",
    subtitle: editionSubtitle(e, int),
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
