// La carte Opportunité de la fiche métier (refonte « Tâches ») : 4 questions. Quelles tâches ?
// Le signal est-il fort ? Où ? Pour quelle application ? Les 3 premières réponses viennent de
// opportunity.ts ; la 4e, des propositions rédigées par IA (task-proposals.json, le fichier que lit
// aussi la page Tâches), pour tous les types de tâches du métier. Fonctions pures, testées dans fiche-opportunity.test.mjs.

import { EXCLUDED_OPPORTUNITIES } from './notes.ts'
import { TASK_RULES, buildOpportunity, classifyDuty, type PickedTask, type TaskType } from './opportunity.ts'
import { RISING_PCT, TOP_PER_TASK, proposalKey, type TaskProposal } from './tasks.ts'
import type { BreakdownItem, OccupationScores } from './types-occupations.ts'

const NBSP = ' '

/** Les tâches retenues d'un type, telles qu'OaSIS les écrit. */
export interface TaskGroup { type: TaskType; label: string; texts: string[] }

/** Les tâches retenues (pickTasks), regroupées par type, dans l'ordre où chaque type apparaît. */
export function groupTasks(tasks: PickedTask[]): TaskGroup[] {
  const groups: TaskGroup[] = []
  for (const t of tasks) {
    const group = groups.find(g => g.type === t.type)
    if (group) group.texts.push(t.text)
    else groups.push({ type: t.type, label: t.label, texts: [t.text] })
  }
  return groups
}

/** Une proposition IA du métier, pour un de ses types de tâches. */
export interface OccupationProposal { type: TaskType; label: string; proposal: TaskProposal }

/** Les propositions du métier, pour les types qu'il fait encore, dans l'ordre où ils apparaissent
 *  dans OaSIS : une proposition dont le métier ne fait plus la tâche n'est pas montrée. */
export function occupationProposals(
  code: string, duties: string[] | null, proposals: Record<string, TaskProposal>,
): OccupationProposal[] {
  const types = [...new Set((duties ?? []).map(classifyDuty).filter((t): t is TaskType => t !== null))]
  return types.flatMap(type => {
    const proposal = proposals[proposalKey(type, code)]
    return proposal ? [{ type, label: TASK_RULES.find(r => r.type === type)!.label, proposal }] : []
  })
}

/** La phrase de la 4e question quand le métier n'a pas de proposition ; null s'il en a. */
export function proposalNote(code: string, nTasks: number, nProposals: number): string | null {
  if (nProposals > 0) return null
  if (code in EXCLUDED_OPPORTUNITIES) {
    return `Pas de proposition${NBSP}: ce métier est écarté du classement des tâches (code à vérifier).`
  }
  if (nTasks === 0) return `Pas de proposition${NBSP}: la règle ne repère aucune tâche répétitive pour ce métier.`
  return `Pas de proposition pour ce métier${NBSP}: elles vont aux ${TOP_PER_TASK} métiers qui pèsent le plus ` +
    `dans chaque tâche et à ceux dont la part des offres monte d'au moins ${RISING_PCT}${NBSP}% sur un an.`
}

/** Ce que la fiche d'un métier fournit pour sa carte Opportunité. */
export interface OccupationForOpportunity {
  noc21_code: string
  is_showcase: boolean
  dynamic_change_pct: number | null
  sectors: BreakdownItem[]
  n_direct_postings: number
  scores: Pick<OccupationScores, 'overall_score' | 'demand_score' | 'dynamic_score' | 'tension_score' |
    'automation_score' | 'wage_change' | 'n_postings_12m'>
}

export interface FicheOpportunity {
  /** 1. Quelles tâches ? */
  taskGroups: TaskGroup[]
  /** Une phrase quand il y a moins de 3 tâches répétitives, sinon null. */
  tasksNote: string | null
  /** 2. Le signal est-il fort ? Les offres sur 12 mois, l'évolution de leur part sur un an, la phrase. */
  n12m: number
  changePct: number | null
  why: string
  /** 3. Où ? */
  family: string
  sectors: string
  /** 4. Pour quelle application ? */
  proposals: OccupationProposal[]
  proposalNote: string | null
}

/** La carte Opportunité d'une fiche métier ; null si le métier n'est pas classé dans la vitrine. */
export function occupationOpportunity(
  o: OccupationForOpportunity, familyLabel: string | null, duties: string[] | null,
  proposals: Record<string, TaskProposal>,
): FicheOpportunity | null {
  if (!o.is_showcase || o.scores.overall_score === null) return null
  const n12m = o.scores.n_postings_12m ?? 0
  const { why, family, sectors, tasks, tasksNote } = buildOpportunity({
    ...o.scores, dynamic_change_pct: o.dynamic_change_pct, wage_change_pct: o.scores.wage_change,
    familyLabel, sectors: o.sectors, nDirect: o.n_direct_postings, n12m, duties,
  })
  const found = occupationProposals(o.noc21_code, duties, proposals)
  return {
    taskGroups: groupTasks(tasks), tasksNote, n12m, changePct: o.dynamic_change_pct, why, family, sectors,
    proposals: found, proposalNote: proposalNote(o.noc21_code, tasks.length, found.length),
  }
}
