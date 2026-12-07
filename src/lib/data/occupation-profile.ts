// La fiche d'un métier : ses tâches principales et les interventions possibles, rédigées par IA,
// et son signal. Les fiches sont rédigées par Claude (Claude Code) d'après docs/ia/consigne-fiches.md,
// à partir des seules tâches OaSIS du métier (oasis-duties.json), puis contrôlées et estampillées par
// scripts/fiches.mjs (fonctions dans profiles-check.ts). Le fichier commité : occupation-profiles.json.

import { TASK_RULES, classifyDuty, type TaskType } from './opportunity.ts'
import { trendDirection, type Approach, type TrendDirection } from './tasks.ts'

/** Une tâche automatisable : un nom d'action (action + objet), 1 ou 2 phrases au présent, les tâches
 *  OaSIS d'où elle vient. L'une au moins de ses sources a un type selon la règle (classifyDuty). */
export interface ProfileTask {
  name: string
  description: string
  /** Les numéros (à partir de 1) des tâches OaSIS du métier qu'elle reprend. */
  sources: number[]
}

/** Une intervention possible d'un cabinet sur une tâche automatisable. */
export interface ProfileIntervention {
  title: string
  /** Le numéro (à partir de 1) de la tâche principale visée. */
  task: number
  approach: Approach
  how: string
  human: string
}

export interface ProfileContent { tasks: ProfileTask[]; interventions: ProfileIntervention[] }

/** Une fiche dans le fichier : son contenu, l'empreinte des tâches OaSIS, la consigne et la date. */
export interface StoredProfile extends ProfileContent { duties_hash: string; prompt_version: number; date: string }

export interface ProfileFile {
  meta: { generated_by: string; consigne: string }
  profiles: Record<string, StoredProfile>
}

// ─── Ce que la fiche affiche (fonctions pures, testées dans occupation-profile.test.mjs) ───

/** Une tâche automatisable à l'écran : son type (l'un des 10 de la page Tâches), son nom et sa phrase. */
export interface ProfileTaskView { type: TaskType; typeLabel: string; name: string; description: string }
/** Une intervention à l'écran, avec le nom et le type de la tâche qu'elle vise. */
export interface ProfileInterventionView {
  title: string; approach: Approach; taskName: string; taskType: TaskType; how: string; human: string
}
export interface OccupationProfileView { tasks: ProfileTaskView[]; interventions: ProfileInterventionView[] }

const TYPE_ORDER = TASK_RULES.map(r => r.type)
const TYPE_LABEL = Object.fromEntries(TASK_RULES.map(r => [r.type, r.label])) as Record<TaskType, string>

/** Le type d'une tâche : celui de sa 1re source typée selon la règle (le contrôle en exige une). */
function taskType(sources: number[], duties: string[]): TaskType {
  for (const n of sources) {
    const type = duties[n - 1] === undefined ? null : classifyDuty(duties[n - 1])
    if (type) return type
  }
  throw new Error(`Tâche sans source typée (sources ${sources.join(', ')}) : lancer npm run fiches -- verifier`)
}

/** La fiche IA d'un métier, prête à afficher : ses tâches triées dans l'ordre des types (TASK_RULES),
 *  ses interventions avec le nom de leur tâche ; null s'il n'en a pas (hors de la vitrine). */
export function occupationProfile(
  code: string, profiles: Record<string, ProfileContent>, duties: Record<string, string[]>,
): OccupationProfileView | null {
  const p = profiles[code]
  if (!p) return null
  const own = duties[code] ?? []
  const tasks = p.tasks.map(t => {
    const type = taskType(t.sources, own)
    return { type, typeLabel: TYPE_LABEL[type], name: t.name, description: t.description }
  })
  return {
    tasks: [...tasks].sort((x, y) => TYPE_ORDER.indexOf(x.type) - TYPE_ORDER.indexOf(y.type)),
    interventions: p.interventions.map(i => {
      // Le contrôle (profiles-check.ts) garantit que chaque intervention vise une tâche qui existe
      const target = tasks[i.task - 1]
      return {
        title: i.title, approach: i.approach, taskName: target?.name ?? '', taskType: target?.type as TaskType,
        how: i.how, human: i.human,
      }
    }),
  }
}

/** Les fiches de tous les métiers qui en ont une, prêtes à afficher (la page Tâches et le rapport). */
export function profileViews(
  profiles: Record<string, ProfileContent>, duties: Record<string, string[]>,
): Record<string, OccupationProfileView> {
  return Object.fromEntries(Object.keys(profiles)
    .map(code => [code, occupationProfile(code, profiles, duties) as OccupationProfileView]))
}

export type SignalLevel = 'fort' | 'moyen' | 'faible'
/** Le signal à l'écran : un titre (« Demande forte »), son explication, puis le sens et l'évolution de la
 *  part des offres sur un an (les 3 derniers mois, comparés aux mêmes mois un an plus tôt). */
export interface OccupationSignal {
  level: SignalLevel; title: string; detail: string
  trend: TrendDirection | null; trendLabel: string | null; changePct: number | null
}

// Le score Demande est un rang centile parmi les métiers notés : à partir de 67, le métier a plus
// d'offres que les 2 tiers des autres ; jusqu'à 33, les 2 tiers des autres en ont plus que lui.
export const STRONG_DEMAND = 67
export const WEAK_DEMAND = 33

/** Le niveau de la demande d'après le score Demande, arrondi comme sur sa carte (66,8 s'affiche 67 :
 *  fort) ; null sans score. */
export function signalLevel(demandScore: number | null): SignalLevel | null {
  if (demandScore === null) return null
  const shown = Math.round(demandScore)
  return shown >= STRONG_DEMAND ? 'fort' : shown <= WEAK_DEMAND ? 'faible' : 'moyen'
}

// « Métiers notés » est défini là où il est employé (règle du projet)
const SCORED = 'des métiers notés (ceux qui en ont au moins 200)'
const LEVEL_TEXT: Record<SignalLevel, { title: string; detail: string }> = {
  fort: { title: 'Demande forte', detail: `Plus d'offres sur 12 mois que les 2 tiers ${SCORED}.` },
  moyen: { title: 'Demande moyenne', detail: `Ses offres sur 12 mois le placent dans le tiers du milieu ${SCORED}.` },
  faible: { title: 'Demande faible', detail: `Moins d'offres sur 12 mois que les 2 tiers ${SCORED}.` },
}
const TREND_LABEL: Record<TrendDirection, string> = {
  hausse: 'En hausse',
  stable: 'Stable',
  recul: 'En recul',
}

/** Le signal d'un métier : son niveau, en mots, et le sens de sa part des offres sur un an (stable
 *  entre −5 % et +5 %, trendDirection) ; null sans score Demande. */
export function occupationSignal(demandScore: number | null, changePct: number | null): OccupationSignal | null {
  const level = signalLevel(demandScore)
  if (!level) return null
  const trend = trendDirection(changePct)
  return { level, ...LEVEL_TEXT[level], trend, trendLabel: trend ? TREND_LABEL[trend] : null, changePct }
}
