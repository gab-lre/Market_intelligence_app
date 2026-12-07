// Le rapport « Tâches automatisables encore demandées » (refonte « Tâches ») : il résume la page
// Tâches pour une édition figée (report-edition.json), avec les tâches OaSIS (oasis-duties.json)
// et les propositions rédigées par IA (task-proposals.json). Chaque affirmation a sa vérification
// dans checkTaskClaims : si l'une est fausse, le rapport ne se construit pas. Fonctions pures,
// testées dans tasks-report.test.mjs (imports en .ts pour node --test).

import { int } from './families-text.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'
import { TASK_RULES, classifyDuty, formatDuty, type TaskType } from './opportunity.ts'
import {
  contextClaims, describeContext, editionSubtitle, joinFr, keep, knownSectorShare, notedPostings,
  type ReportEdition,
} from './report-context.ts'
import {
  RISING_PCT, SIGNAL_TEXT, STABLE_PCT, TOP_PER_TASK, buildTaskRanking, editionTaskOccupations, trendDirection,
  type Approach, type TaskProposal, type TaskRanking, type TaskSignal,
} from './tasks.ts'

/** Les tâches détaillées dans le rapport, et le nombre de métiers montrés pour chacune. */
const TOP_TASKS = 5
const PER_TASK = 2

export type TaskClaimId = 'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows' | 'several_over_third'
  | 'all_decline' | 'sector_mostly_unknown' | 'top_tasks_have_proposals' | 'excluded_note_current'

/** Une ligne du tableau des 10 tâches. */
export interface ReportTaskRow {
  type: TaskType; rank: number; label: string; demand: number; nOccupations: number
  signal: TaskSignal; trendPct: number | null
  /** Le premier domaine : la famille de métiers qui pèse le plus dans sa demande. */
  domain: string
}

/** Un métier montré pour une tâche : son nom (avec * s'il a une note de lecture), sa 1re tâche
 *  OaSIS de ce type et la proposition rédigée par IA. */
export interface ReportTaskOccupation { code: string; name: string; duty: string; proposal: TaskProposal }

export interface ReportTask {
  type: TaskType; rank: number; label: string; examples: string; occupations: ReportTaskOccupation[]
}

/** Ce que la page affiche : le texte est rédigé et formaté ; les chiffres du tableau, non. */
export interface TasksReport {
  title: string; subtitle: string
  /** 4 lignes. */
  essentials: string[]
  table: ReportTaskRow[]
  topTasksIntro: string
  topTasks: ReportTask[]
  /** Les métiers écartés (EXCLUDED_OPPORTUNITIES) : l'encadré « Un code à vérifier ». */
  excluded: { code: string; name: string; text: string }[]
  context: string
  notSaid: string[]; footnotes: string[]
}

const rankingOf = (e: ReportEdition, duties: Record<string, string[]>, proposals: Record<string, TaskProposal>) =>
  buildTaskRanking(editionTaskOccupations(e), duties, proposals)

/** Les métiers classés de l'édition : un score général, hors code à vérifier. */
const rankedOf = (e: ReportEdition) =>
  e.showcase.occupations.filter(o => o.overall_score !== null && !(o.noc21_code in EXCLUDED_OPPORTUNITIES))

/** Pour chacune des 5 premières tâches, 2 métiers retenus qui ont une proposition : les plus demandés
 *  de ceux qui ne sont pas déjà montrés pour une tâche mieux classée, puis, à défaut, les plus demandés
 *  de ceux déjà montrés. Ils restent dans l'ordre de la demande. */
function pickShown(ranking: TaskRanking) {
  const seen = new Set<string>()
  return ranking.tasks.slice(0, TOP_TASKS).map(task => {
    const candidates = task.occupations.filter(o => o.selected && o.proposal)
    const chosen = [...candidates.filter(o => !seen.has(o.code)), ...candidates.filter(o => seen.has(o.code))]
      .slice(0, PER_TASK)
    for (const o of chosen) seen.add(o.code)
    return { task, picked: candidates.filter(o => chosen.includes(o)) }
  })
}

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkTaskClaims(
  e: ReportEdition, duties: Record<string, string[]>, proposals: Record<string, TaskProposal>,
): TaskClaimId[] {
  const ranking = rankingOf(e, duties, proposals)
  const occupation = (code: string) => e.showcase.occupations.find(o => o.noc21_code === code)
  const holds: Record<TaskClaimId, boolean> = {
    // Le contexte (report-context.ts)
    ...contextClaims(e),
    // L'essentiel : « les N tâches les plus demandées … plus d'1 offre sur 3 » (au moins 2 ; elles sont
    // toutes nommées, la part suivant la demande).
    several_over_third: ranking.tasks.filter(t => t.share > 1 / 3).length >= 2,
    // L'essentiel : « pour les 10 tâches, la part des offres … baisse sur un an ».
    all_decline: ranking.tasks.every(t => trendDirection(t.trendPct) === 'recul'),
    // L'essentiel : « le secteur n'est connu que pour X % des offres » : une minorité.
    sector_mostly_unknown: knownSectorShare(rankedOf(e)) < 0.5,
    // Les 5 tâches : 2 métiers chacune, avec leur proposition (sinon : npm run propositions -- a-faire).
    top_tasks_have_proposals: pickShown(ranking).every(s => s.picked.length === PER_TASK),
    // L'encadré : la note d'un métier écarté cite le nombre d'offres de cette édition.
    excluded_note_current: Object.keys(EXCLUDED_OPPORTUNITIES).every(code => {
      const o = occupation(code)
      return o === undefined || notedPostings(OCCUPATION_NOTES[code] ?? '') === o.n_postings_12m
    }),
  }
  return (Object.keys(holds) as TaskClaimId[]).filter(id => !holds[id])
}

const quoted = (label: string) => `« ${label} »`

/** Le rapport complet. Lève une erreur si une affirmation n'est plus vraie dans cette édition. */
export function buildTasksReport(
  e: ReportEdition, duties: Record<string, string[]>, proposals: Record<string, TaskProposal>,
): TasksReport {
  const failing = checkTaskClaims(e, duties, proposals)
  if (failing.length > 0) throw new Error(`Affirmations fausses dans l'édition : ${failing.join(', ')}`)

  const ranking = rankingOf(e, duties, proposals)
  const tasks = ranking.tasks
  const n = tasks.length

  // Les cas documentés (notes.ts) portent un astérisque, expliqué en bas de page.
  let starred = false
  const name = (code: string, label: string) => {
    if (!(code in OCCUPATION_NOTES)) return label
    starred = true
    return `${label}*`
  }

  // L'essentiel
  const strong = tasks.filter(t => t.signal === 'fort').length
  const overThird = tasks.filter(t => t.share > 1 / 3)
  const least = tasks.reduce((best, t) => ((t.trendPct ?? -Infinity) > (best.trendPct ?? -Infinity) ? t : best))
  const lead = tasks[0]?.domains[0]?.label ?? ''
  const sameLead = tasks.findIndex(t => t.domains[0]?.label !== lead)
  const nLead = sameLead === -1 ? n : sameLead
  const essentials = [
    `Parmi les ${ranking.nRanked} métiers classés (les métiers suivis qui ont un score général, hors code à ` +
      `vérifier), ${ranking.nWithTasks} ont au moins une tâche répétitive dans leur description officielle ` +
      `(OaSIS) ; ils ont publié ${int(ranking.demandWithTasks)} offres sur les 12 derniers mois.`,
    `Les ${overThird.length} tâches les plus demandées sont ${joinFr(overThird.map(t => quoted(t.label)))} : pour ` +
      "chacune, les métiers qui la font publient plus d'1 offre sur 3 de celles des métiers classés. " +
      `${strong} des ${n} tâches ont un signal fort : ${SIGNAL_TEXT.fort}.`,
    `Pour les ${n} tâches, la part des offres des métiers qui les font baisse sur un an : encore demandées ne ` +
      `veut pas dire en hausse. ${quoted(least.label)} recule le moins.`,
    `Le secteur d'activité n'est connu que pour ${Math.round(knownSectorShare(rankedOf(e)) * 100)} % des offres ` +
      'des métiers classés, celles que les employeurs publient directement : le rapport situe donc chaque tâche ' +
      'par domaine, la famille de métiers qui pèse le plus dans sa demande. ' +
      (nLead >= 2 ? `${quoted(lead)} est le premier domaine des ${nLead} tâches les plus demandées.`
        : `${quoted(lead)} est le premier domaine de la tâche la plus demandée.`),
  ]

  const table = tasks.map(t => ({
    type: t.type, rank: t.rank, label: t.label, demand: t.demand, nOccupations: t.nOccupations,
    signal: t.signal, trendPct: t.trendPct, domain: t.domains[0]?.label ?? '—',
  }))

  // Les 5 tâches les plus demandées, et le compte des approches de toutes les propositions
  const topTasks = pickShown(ranking).map(({ task, picked }) => ({
    type: task.type, rank: task.rank, label: task.label, examples: task.examples,
    occupations: picked.map(o => ({
      code: o.code, name: name(o.code, o.name), duty: formatDuty(o.duties[0]), proposal: o.proposal as TaskProposal,
    })),
  }))
  const all = tasks.flatMap(t => t.occupations).filter(o => o.selected && o.proposal)
  const count = (a: Approach) => all.filter(o => o.proposal?.approach === a).length
  const topTasksIntro = `Pour chacune des ${TOP_TASKS} tâches les plus demandées : ${PER_TASK} métiers, leur ` +
    'première tâche OaSIS de ce type et la proposition rédigée par IA pour eux. Ce sont, parmi les métiers ' +
    `retenus pour une proposition (les ${TOP_PER_TASK} qui pèsent le plus dans la tâche et ceux dont la part des ` +
    `offres monte d'au moins ${RISING_PCT} % sur un an), les ${PER_TASK} plus demandés qui ne sont pas déjà cités ` +
    "plus haut (à défaut, les plus demandés de ceux déjà cités) ; la page Tâches les montre tous. Sur les " +
    `${all.length} propositions de l'app, ${count('outil')} s'appuient sur un outil existant, ` +
    `${count('assistant')} sur un assistant IA et ${count('processus')} sur l'automatisation d'un processus.`

  // L'encadré : les métiers écartés, leur note et les tâches où leurs offres auraient compté
  const excluded = Object.keys(EXCLUDED_OPPORTUNITIES).flatMap(code => {
    const o = e.showcase.occupations.find(x => x.noc21_code === code)
    if (!o) return []
    const types = new Set((duties[code] ?? []).map(classifyDuty))
    const labels = TASK_RULES.filter(r => types.has(r.type)).map(r => quoted(r.label))
    const where = labels.length > 0 ? ` Sans cet écart, ses offres compteraient dans ${joinFr(labels)}.` : ''
    return [{ code, name: o.name, text: keep(`${o.name} (${code}). ${OCCUPATION_NOTES[code] ?? ''}${where} Une ` +
      "règle d'affichage : ses scores ne changent pas, et sa fiche explique le cas.") }]
  })

  const notSaid = [
    'Ce que vaut une proposition : rédigée par IA à partir des seules tâches OaSIS du métier, elle ne tient ' +
      'compte ni des coûts, ni des outils déjà en place, ni de la faisabilité. C’est un point de départ, à ' +
      'valider avec l’employeur.',
    'Quelles offres citent une tâche : une offre ne décrit pas les tâches du poste. La demande d’une tâche est ' +
      'celle des métiers qui la font, et un métier compte dans chacune de ses tâches.',
    'Les tâches d’un poste précis : OaSIS décrit le métier type, pas chaque emploi.',
    'La cause : aucune période d’avant ChatGPT ne permet de comparer. Le rapport décrit des signaux, pas des causes.',
    'Le nombre de candidats : les offres mesurent la demande des employeurs, pas la rareté des profils ni une pénurie.',
    'Qui recrute : les données ne donnent ni le nom ni la taille des employeurs.',
    'L’effet des règles sur les travailleurs étrangers temporaires, modifiées en 2024, qui peut peser sur certains métiers.',
  ]

  const footnotes = [
    ...(starred ? ['* Chiffre à nuancer, expliqué sur la fiche du métier.'] : []),
    `Demande : les offres des 12 derniers mois des métiers qui font la tâche. Signal fort : ${SIGNAL_TEXT.fort} ; ` +
      `moyen : ${SIGNAL_TEXT.moyen} ; faible : ${SIGNAL_TEXT.faible}. Tendance : l’évolution sur un an de la ` +
      `part des offres de ces métiers, stable entre −${STABLE_PCT} % et +${STABLE_PCT} %.`,
    'Tâches : OaSIS 2025 v1.0, Fonctions principales (EDSC), citées telles quelles et coupées après 2 lignes ; ' +
      'la règle de l’app (page Méthode) repère les tâches répétitives et leur donne un des 10 types.',
    'Propositions : rédigées par Claude (Anthropic) dans Claude Code, avec une consigne versionnée, à partir des ' +
      'tâches OaSIS du métier ; « automatisable en grande partie » ou « en partie » est une estimation de l’IA.',
    'Métiers suivis, métiers classés et domaines (les familles de métiers) : voir la page Méthode.',
  ]

  return {
    title: 'Tâches automatisables encore demandées',
    subtitle: editionSubtitle(e, int),
    essentials: essentials.map(keep),
    table,
    topTasksIntro: keep(topTasksIntro),
    topTasks,
    excluded,
    context: keep(describeContext(e)),
    notSaid: notSaid.map(keep),
    footnotes: footnotes.map(keep),
  }
}
