// Le rapport « Tâches automatisables encore demandées » : il résume la page Tâches pour une édition
// figée (report-edition.json), avec les tâches et les interventions des fiches métier
// (occupation-profiles.json, rédigées par IA). Chaque affirmation a sa vérification
// dans checkTaskClaims : si l'une est fausse, le rapport ne se construit pas. Fonctions pures,
// testées dans tasks-report.test.mjs (imports en .ts pour node --test).

import { int } from './families-text.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'
import type { OccupationProfileView, ProfileInterventionView } from './occupation-profile.ts'
import type { TaskType } from './opportunity.ts'
import {
  editionSubtitle, joinFr, keep, knownSectorShare,
  type ReportEdition,
} from './report-context.ts'
import {
  SIGNAL_TEXT, STABLE_PCT, buildTaskRanking, editionTaskOccupations, trendDirection,
  type TaskRanking, type TaskSignal,
} from './tasks.ts'

/** Les tâches détaillées dans le rapport, et le nombre de métiers montrés pour chacune. */
const TOP_TASKS = 5
const PER_TASK = 2

export type TaskClaimId = 'gap_opposite' | 'several_over_third' | 'all_decline' | 'sector_mostly_unknown'
  | 'top_tasks_have_interventions'

/** Une ligne du tableau des 10 tâches. */
export interface ReportTaskRow {
  type: TaskType; rank: number; label: string; demand: number; nOccupations: number
  signal: TaskSignal; trendPct: number | null
  /** Le premier domaine : la famille de métiers qui pèse le plus dans sa demande. */
  domain: string
}

/** Un métier montré pour une tâche : son nom (avec * s'il a une note de lecture), et la 1re intervention
 *  de sa fiche pour ce type, avec le nom de la tâche qu'elle vise. */
export interface ReportTaskOccupation { code: string; name: string; task: string; intervention: ProfileInterventionView }

export interface ReportTask {
  type: TaskType; rank: number; label: string; summary: string; occupations: ReportTaskOccupation[]
}

/** Ce que la page affiche : le texte est rédigé et formaté ; les chiffres du tableau, non. */
export interface TasksReport {
  title: string; subtitle: string
  /** 4 lignes. */
  essentials: string[]
  table: ReportTaskRow[]
  topTasksIntro: string
  topTasks: ReportTask[]
  notSaid: string[]; footnotes: string[]
}

type Profiles = Record<string, OccupationProfileView>

const rankingOf = (e: ReportEdition, profiles: Profiles) => buildTaskRanking(editionTaskOccupations(e), profiles)

/** Les métiers classés de l'édition : un score général, hors code à vérifier. */
const rankedOf = (e: ReportEdition) =>
  e.showcase.occupations.filter(o => o.overall_score !== null && !(o.noc21_code in EXCLUDED_OPPORTUNITIES))

/** Pour chacune des 5 premières tâches, 2 métiers qui ont une intervention de ce type : les plus demandés
 *  de ceux qui ne sont pas déjà montrés pour une tâche mieux classée, puis, à défaut, les plus demandés
 *  de ceux déjà montrés. Ils restent dans l'ordre de la demande. */
function pickShown(ranking: TaskRanking) {
  const seen = new Set<string>()
  return ranking.tasks.slice(0, TOP_TASKS).map(task => {
    const candidates = task.occupations.filter(o => o.interventions.length > 0)
    const chosen = [...candidates.filter(o => !seen.has(o.code)), ...candidates.filter(o => seen.has(o.code))]
      .slice(0, PER_TASK)
    for (const o of chosen) seen.add(o.code)
    return { task, picked: candidates.filter(o => chosen.includes(o)) }
  })
}

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkTaskClaims(e: ReportEdition, profiles: Profiles): TaskClaimId[] {
  const ranking = rankingOf(e, profiles)
  const t = e.trend
  const holds: Record<TaskClaimId, boolean> = {
    // L'essentiel : « la part … a baissé de X %, alors que celle de métiers comparables … a augmenté ».
    gap_opposite: t.automatable_change_pct < 0 && t.control_change_pct > 0,
    // L'essentiel : « les N tâches les plus demandées … plus d'1 offre sur 3 » (au moins 2 ; elles sont
    // toutes nommées, la part suivant la demande).
    several_over_third: ranking.tasks.filter(x => x.share > 1 / 3).length >= 2,
    // L'essentiel : « elle baisse sur un an pour les 10 tâches ».
    all_decline: ranking.tasks.every(x => trendDirection(x.trendPct) === 'recul'),
    // Ce que ces données ne disent pas : « le secteur n'est connu que pour X % des offres » : une minorité.
    sector_mostly_unknown: knownSectorShare(rankedOf(e)) < 0.5,
    // Les 5 tâches : 2 métiers chacune, avec une intervention de leur fiche pour ce type.
    top_tasks_have_interventions: pickShown(ranking).every(x => x.picked.length === PER_TASK),
  }
  return (Object.keys(holds) as TaskClaimId[]).filter(id => !holds[id])
}

const quoted = (label: string) => `« ${label} »`
const pct = (value: number) => `${Math.round(Math.abs(value))} %`

/** Le rapport complet. Lève une erreur si une affirmation n'est plus vraie dans cette édition. */
export function buildTasksReport(e: ReportEdition, profiles: Profiles): TasksReport {
  const failing = checkTaskClaims(e, profiles)
  if (failing.length > 0) throw new Error(`Affirmations fausses dans l'édition : ${failing.join(', ')}`)

  const ranking = rankingOf(e, profiles)
  const tasks = ranking.tasks
  const n = tasks.length
  const t = e.trend
  const first = t.yearly[0].year
  const last = t.yearly[t.yearly.length - 1].year

  // Les cas documentés (notes.ts) portent un astérisque, expliqué en bas de page.
  let starred = false
  const name = (code: string, label: string) => {
    if (!(code in OCCUPATION_NOTES)) return label
    starred = true
    return `${label}*`
  }

  // L'essentiel : ce qui est demandé, quoi, ce qui recule, et le contexte, en 4 phrases simples
  const overThird = tasks.filter(x => x.share > 1 / 3)
  const least = tasks.reduce((best, x) => ((x.trendPct ?? -Infinity) > (best.trendPct ?? -Infinity) ? x : best))
  const essentials = [
    `${ranking.nWithTasks} des ${ranking.nRanked} métiers classés ont des tâches automatisables. Ils ont publié ` +
      `${int(ranking.demandWithTasks)} offres sur les 12 derniers mois.`,
    `Les tâches les plus demandées sont ${joinFr(overThird.map(x => quoted(x.label)))}. Pour chacune, les ` +
      "métiers qui la font publient plus d'1 offre sur 3 des métiers classés.",
    `Toutes les tâches reculent : sur un an, la part des offres des métiers qui les font baisse pour les ${n}. ` +
      `${quoted(least.label)} recule le moins.`,
    `Le recul touche ces métiers dans leur ensemble : de ${first} à ${last}, leur part des offres a baissé de ` +
      `${pct(t.automatable_change_pct)}, alors que celle de métiers comparables, peu automatisables, a augmenté ` +
      `de ${pct(t.control_change_pct)}. Ce n'est pas une preuve d'automatisation.`,
  ]

  const table = tasks.map(x => ({
    type: x.type, rank: x.rank, label: x.label, demand: x.demand, nOccupations: x.nOccupations,
    signal: x.signal, trendPct: x.trendPct, domain: x.domains[0]?.label ?? '—',
  }))

  // Les 5 tâches les plus demandées : 2 métiers chacune, avec l'intervention de leur fiche
  const topTasks = pickShown(ranking).map(({ task, picked }) => ({
    type: task.type, rank: task.rank, label: task.label, summary: task.summary,
    occupations: picked.map(o => ({
      code: o.code, name: name(o.code, o.name), task: o.interventions[0].taskName, intervention: o.interventions[0],
    })),
  }))
  const topTasksIntro = `Pour chacune, ${PER_TASK} métiers qui la font et une intervention possible, tirée de leur fiche.`

  const notSaid = [
    'Ce que vaut une intervention : rédigée par IA à partir des seules tâches OaSIS du métier, elle ne tient ' +
      'compte ni des coûts, ni des outils déjà en place, ni de la faisabilité. C’est un point de départ, à ' +
      'valider avec l’employeur.',
    'Quelles offres citent une tâche : une offre ne décrit pas les tâches du poste. La demande d’une tâche est ' +
      'celle des métiers qui la font, et un métier compte dans chacune de ses tâches.',
    `Le secteur de la plupart des offres : il n’est connu que pour ${Math.round(knownSectorShare(rankedOf(e)) * 100)} % ` +
      'des offres, celles que les employeurs publient directement.',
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
    'Métiers classés : les métiers suivis par l’app qui ont un score général. Métiers comparables : des métiers ' +
      'peu automatisables, de mêmes niveaux de formation et d’expérience. Voir la page Méthode.',
  ]

  return {
    title: 'Tâches automatisables encore demandées',
    subtitle: editionSubtitle(e, int),
    essentials: essentials.map(keep),
    table,
    topTasksIntro: keep(topTasksIntro),
    topTasks,
    notSaid: notSaid.map(keep),
    footnotes: footnotes.map(keep),
  }
}
