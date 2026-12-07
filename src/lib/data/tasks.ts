// Le classement des tâches automatisables encore demandées (page Tâches en index des fiches).
// Une tâche est un des 10 types de TASK_RULES ; un métier la fait si sa fiche (occupation-profiles.json)
// montre au moins une tâche de ce type : la page Tâches ne renvoie jamais vers une fiche qui n'en
// parle pas. Les offres ne décrivent pas les tâches : la demande d'une tâche est donc celle des
// métiers qui la font. Seuls comptent les métiers classés (un score général), sans ceux de
// EXCLUDED_OPPORTUNITIES. Fonctions pures, testées dans tasks.test.mjs.

import { signed } from './families-text.ts'
import { EXCLUDED_OPPORTUNITIES } from './notes.ts'
import type { OccupationProfileView, ProfileInterventionView } from './occupation-profile.ts'
import { TASK_RULES, type TaskType } from './opportunity.ts'
import type { OccupationScores, OccupationSector, OccupationSummary } from './types-occupations.ts'

const NBSP = '\u00a0'

/** Signal fort : la tâche pèse au moins 1 offre sur 4 des métiers classés ; moyen : 1 sur 10. */
export const SIGNAL_STRONG = 0.25
export const SIGNAL_MEDIUM = 0.10
/** Une tendance entre −5 % et +5 % (exclus) est « stable ». */
export const STABLE_PCT = 5
/** Les seuils du signal, en clair (la page Tâches et la page Méthode). */
export const SIGNAL_TEXT: Record<'fort' | 'moyen' | 'faible', string> = {
  fort: "au moins 1 offre sur 4 des métiers classés",
  moyen: "de 1 offre sur 10 à 1 sur 4",
  faible: "moins d'1 offre sur 10",
}

/** Un métier de la vitrine, tel que le classement le lit (Supabase en direct, ou l'édition). */
export interface TaskOccupationInput {
  code: string
  name: string
  /** Le libellé de sa famille (le domaine), ou null. */
  family: string | null
  n12m: number
  /** Les offres des mêmes 3 mois, un an plus tôt (le poids de sa Dynamique). */
  nPrev3m: number | null
  /** L'évolution de sa part des offres sur un an, en % ; null sans Dynamique. */
  changePct: number | null
  /** Vrai s'il a un score général. */
  ranked: boolean
  /** Les offres directes (les seules qui donnent le secteur) et leurs secteurs. */
  nDirect: number
  sectors: { label: string; n: number }[]
}

export type Approach = 'outil' | 'processus' | 'assistant'

export type TaskSignal = 'fort' | 'moyen' | 'faible'

/** Un métier qui fait la tâche. */
export interface TaskOccupation {
  code: string
  name: string
  family: string | null
  n12m: number
  changePct: number | null
  /** Ses tâches de ce type, telles que sa fiche les nomme, dans l'ordre de la fiche. */
  tasks: string[]
  /** Ses interventions sur ces tâches (vide si aucune). */
  interventions: ProfileInterventionView[]
}

export interface Share { label: string; share: number }

export interface TaskSummary {
  type: TaskType
  label: string
  /** Les mots repérés, en clair (« saisir, enregistrer… »). */
  examples: string
  rank: number
  /** Les offres des 12 derniers mois des métiers qui font la tâche. */
  demand: number
  nOccupations: number
  /** La part de la demande dans les offres des métiers classés (0 à 1). */
  share: number
  signal: TaskSignal
  /** L'évolution de la part des offres de ces métiers sur un an, en % ; null sans Dynamique. */
  trendPct: number | null
  /** Les domaines (familles), en parts de la demande, du plus grand au plus petit. */
  domains: Share[]
  /** Les 3 premiers secteurs, en parts des offres directes de ces métiers. */
  sectors: Share[]
  /** La part de la demande dont le secteur est connu (les offres directes). */
  sectorKnownShare: number
  /** Les métiers, du plus demandé au moins demandé. */
  occupations: TaskOccupation[]
}

export interface TaskRanking {
  tasks: TaskSummary[]
  /** Les métiers classés (hors métiers écartés) et leurs offres. */
  nRanked: number
  totalDemand: number
  /** Ceux qui ont au moins une tâche automatisable sur leur fiche, et leurs offres (chaque métier compté une fois). */
  nWithTasks: number
  demandWithTasks: number
}

export const taskSignal = (share: number): TaskSignal =>
  share >= SIGNAL_STRONG ? 'fort' : share >= SIGNAL_MEDIUM ? 'moyen' : 'faible'

/** La Dynamique des métiers, pondérée par leurs offres un an plus tôt : c'est exactement
 *  l'évolution de la part de leur somme, sans avoir à connaître le total du marché. */
export function taskTrend(occupations: { nPrev3m: number | null; changePct: number | null }[]): number | null {
  const withDynamic = occupations.filter(o => o.changePct !== null && (o.nPrev3m ?? 0) > 0)
  const weight = withDynamic.reduce((sum, o) => sum + (o.nPrev3m as number), 0)
  if (weight === 0) return null
  return withDynamic.reduce((sum, o) => sum + (o.nPrev3m as number) * (o.changePct as number), 0) / weight
}

export type TrendDirection = 'hausse' | 'stable' | 'recul'
export function trendDirection(pct: number | null): TrendDirection | null {
  if (pct === null) return null
  return Math.abs(pct) < STABLE_PCT ? 'stable' : pct > 0 ? 'hausse' : 'recul'
}

/** Des comptes par libellé → des parts, du plus grand au plus petit (à égalité, l'ordre alphabétique). */
function toShares(counts: Map<string, number>, total: number): Share[] {
  return [...counts].map(([label, n]) => ({ label, share: total > 0 ? n / total : 0 }))
    .sort((a, b) => b.share - a.share || a.label.localeCompare(b.label))
}

function addTo(counts: Map<string, number>, label: string, n: number) {
  counts.set(label, (counts.get(label) ?? 0) + n)
}

/** Le classement des 10 types de tâches, du plus demandé au moins demandé. */
export function buildTaskRanking(
  occupations: TaskOccupationInput[], profiles: Record<string, OccupationProfileView>,
): TaskRanking {
  const ranked = occupations.filter(o => o.ranked && !(o.code in EXCLUDED_OPPORTUNITIES))
  const totalDemand = ranked.reduce((sum, o) => sum + o.n12m, 0)
  const withTasks = new Set<string>()

  const tasks = TASK_RULES.map(rule => {
    const doers = ranked
      .map(o => ({ o, own: (profiles[o.code]?.tasks ?? []).filter(t => t.type === rule.type).map(t => t.name) }))
      .filter(({ own }) => own.length > 0)
      .sort((a, b) => b.o.n12m - a.o.n12m || a.o.code.localeCompare(b.o.code))
    doers.forEach(({ o }) => withTasks.add(o.code))
    const demand = doers.reduce((sum, { o }) => sum + o.n12m, 0)
    const domains = new Map<string, number>()
    const sectors = new Map<string, number>()
    let nDirect = 0
    for (const { o } of doers) {
      addTo(domains, o.family ?? 'Hors des familles de la vitrine', o.n12m)
      nDirect += o.nDirect
      for (const s of o.sectors) addTo(sectors, s.label, s.n)
    }
    const share = totalDemand > 0 ? demand / totalDemand : 0
    return {
      type: rule.type, label: rule.label, examples: rule.examples, rank: 0, demand,
      nOccupations: doers.length, share, signal: taskSignal(share),
      trendPct: taskTrend(doers.map(({ o }) => o)),
      domains: toShares(domains, demand),
      sectors: toShares(sectors, nDirect).slice(0, 3),
      sectorKnownShare: demand > 0 ? nDirect / demand : 0,
      occupations: doers.map(({ o, own }) => ({
        code: o.code, name: o.name, family: o.family, n12m: o.n12m, changePct: o.changePct, tasks: own,
        interventions: (profiles[o.code]?.interventions ?? []).filter(i => i.taskType === rule.type),
      })),
    }
  })
    // À égalité de demande, l'ordre de TASK_RULES (le tri de JavaScript est stable)
    .sort((a, b) => b.demand - a.demand)
    .map((t, i) => ({ ...t, rank: i + 1 }))

  return {
    tasks, nRanked: ranked.length, totalDemand,
    nWithTasks: withTasks.size,
    demandWithTasks: ranked.filter(o => withTasks.has(o.code)).reduce((sum, o) => sum + o.n12m, 0),
  }
}

/** Les tâches d'un métier pour un type, chacune avec les interventions qui la visent (aucune parfois) :
 *  le dépliant de la page Tâches ne laisse jamais croire qu'une intervention couvre une autre tâche. */
export function taskLines(o: Pick<TaskOccupation, 'tasks' | 'interventions'>): { task: string; interventions: ProfileInterventionView[] }[] {
  return o.tasks.map(task => ({ task, interventions: o.interventions.filter(i => i.taskName === task) }))
}

/** Une tâche du tableau de bord : son rang, sa demande et son signal, sans le détail par métier. */
export type TaskHeadline = Pick<TaskSummary, 'type' | 'label' | 'rank' | 'demand' | 'nOccupations' | 'signal'>

/** Les premières tâches du classement, pour le tableau de bord. */
export function topTasks(tasks: TaskSummary[], n = 5): TaskHeadline[] {
  return tasks.slice(0, n).map(({ type, label, rank, demand, nOccupations, signal }) =>
    ({ type, label, rank, demand, nOccupations, signal }))
}

/** Une phrase sur les tendances des tâches, qui ne dit que ce que les chiffres montrent. */
export function describeTrends(tasks: Pick<TaskSummary, 'label' | 'trendPct'>[]): string {
  const known = tasks.filter((t): t is typeof t & { trendPct: number } => t.trendPct !== null)
  if (known.length > 0 && known.every(t => trendDirection(t.trendPct) === 'recul')) {
    const least = known.reduce((best, t) => (t.trendPct > best.trendPct ? t : best))
    return `Toutes les tâches reculent sur un an. Celle qui recule le moins${NBSP}: ${least.label} ` +
      `(${signed(least.trendPct)}).`
  }
  const count = (d: string) => known.filter(t => trendDirection(t.trendPct) === d).length
  const parts = ([['hausse', 'en hausse', 'en hausse'], ['stable', 'stable', 'stables'], ['recul', 'en recul', 'en recul']] as const)
    .map(([d, one, many]) => [count(d), one, many] as const).filter(([n]) => n > 0)
    .map(([n, one, many], i) => `${n}${i === 0 ? ` tâche${n > 1 ? 's' : ''}` : ''} ${n > 1 ? many : one}`)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}` : parts[0] ?? ''
  return `Sur un an${NBSP}: ${list}.`
}

/** Un métier lu dans Supabase (getOccupations), avec le libellé de sa famille et ses secteurs. */
export function toTaskOccupation(
  o: Pick<OccupationSummary, 'noc21_code' | 'noc21_name' | 'dynamic_change_pct'> &
    { scores: Pick<OccupationScores, 'n_postings_12m' | 'n_postings_prev_3m' | 'overall_score'> },
  family: string | null, sectors: OccupationSector[],
): TaskOccupationInput {
  return {
    code: o.noc21_code, name: o.noc21_name, family,
    n12m: o.scores.n_postings_12m ?? 0, nPrev3m: o.scores.n_postings_prev_3m, changePct: o.dynamic_change_pct,
    ranked: o.scores.overall_score !== null,
    nDirect: sectors.reduce((sum, s) => sum + s.n_postings, 0),
    sectors: sectors.map(s => ({ label: s.sector, n: s.n_postings })),
  }
}

/** Ce que l'adaptateur lit dans l'édition figée (pipeline/report.py, showcase_block). */
interface EditionForTasks {
  families: { family_code: string; label: string }[]
  showcase: { occupations: {
    noc21_code: string; name: string; family_code: string | null; n_postings_12m: number
    n_postings_prev_3m: number | null; change_pct: number | null; overall_score: number | null
    n_direct_postings: number; top_sectors: { sector: string; share: number }[]
  }[] }
}

/** Les métiers de l'édition, prêts pour le classement (le rapport). */
export function editionTaskOccupations(e: EditionForTasks): TaskOccupationInput[] {
  const labels = new Map(e.families.map(f => [f.family_code, f.label]))
  return e.showcase.occupations.map(o => ({
    code: o.noc21_code, name: o.name, family: o.family_code ? labels.get(o.family_code) ?? null : null,
    n12m: o.n_postings_12m, nPrev3m: o.n_postings_prev_3m, changePct: o.change_pct,
    ranked: o.overall_score !== null, nDirect: o.n_direct_postings,
    // L'édition donne les parts des 3 premiers secteurs ; on revient aux offres
    sectors: o.top_sectors.map(s => ({ label: s.sector, n: s.share * o.n_direct_postings })),
  }))
}
