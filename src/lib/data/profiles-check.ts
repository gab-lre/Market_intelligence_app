// Les contrôles des fiches métier rédigées par IA (occupation-profiles.json) : les règles de chaque
// fiche, l'empreinte des tâches OaSIS et ce qui reste à rédiger. Ce fichier n'est lu que par
// scripts/fiches.mjs et par les tests (il utilise node:crypto, via tasksHash) : l'app lit le JSON.
// Une fiche ne dépend que des tâches OaSIS du métier (oasis-duties.json).

import type { ProfileContent, ProfileFile, ProfileTask, StoredProfile } from './occupation-profile.ts'
import { classifyDuty, isHeading, type TaskType } from './opportunity.ts'
import { checkText, tasksHash } from './proposals.ts'
import type { Approach } from './tasks.ts'

/** La version de la consigne (docs/ia/consigne-fiches.md). La changer : toutes les fiches sont à refaire. */
export const PROFILE_PROMPT_VERSION = 1
export const MIN_PROFILE_TASKS = 2
export const MAX_PROFILE_TASKS = 6
export const MAX_TASK_NAME = 40
export const MAX_TASK_DESCRIPTION = 140
export const MAX_INTERVENTIONS = 3
export const MAX_INTERVENTION_TITLE = 40
export const MAX_HOW = 160
export const MAX_INTERVENTION_HUMAN = 100
const APPROACHES: Approach[] = ['outil', 'processus', 'assistant']

export interface ProfileTodo {
  code: string
  reason: 'absente' | 'tâches modifiées'
  /** Les tâches OaSIS numérotées, chacune avec son type selon la règle (null : sans type). */
  duties: { n: number; text: string; type: TaskType | null }[]
}

const isIndex = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max
const isObject = (x: unknown): x is object => typeof x === 'object' && x !== null

/** Un nom sans point final ; une description qui finit par un point. */
function checkSentence(key: string, task: ProfileTask): string[] {
  const errors = [
    ...checkText(key, 'name', task.name, MAX_TASK_NAME),
    ...checkText(key, 'description', task.description, MAX_TASK_DESCRIPTION),
  ]
  if (typeof task.name === 'string' && task.name.trim().endsWith('.')) errors.push(`${key} : name finit par un point final`)
  if (typeof task.description === 'string' && !task.description.trim().endsWith('.')) {
    errors.push(`${key} : description sans point final`)
  }
  return errors
}

/** Les sources d'une tâche principale : au moins une, chacune une tâche OaSIS qui n'est pas un intertitre. */
function checkSources(key: string, task: ProfileTask, duties: string[]): string[] {
  if (!Array.isArray(task.sources) || task.sources.length === 0) return [`${key} : sources vides`]
  return task.sources.flatMap(n => {
    if (!isIndex(n, duties.length)) return [`${key} : source n° ${n} inconnue (${duties.length} tâches OaSIS)`]
    return isHeading(duties[n - 1]) ? [`${key} : la source n° ${n} est un intertitre`] : []
  })
}

/** Le badge « Automatisable » : un booléen, permis seulement si l'une des sources a un type. */
function checkBadge(key: string, task: ProfileTask, duties: string[]): string[] {
  if (typeof task.automatable !== 'boolean') return [`${key} : automatable n'est pas vrai ou faux`]
  if (!task.automatable || !Array.isArray(task.sources)) return []
  const typed = task.sources.some(n => isIndex(n, duties.length) && classifyDuty(duties[n - 1]) !== null)
  return typed ? [] : [`${key} : automatisable sans aucune source typée par la règle`]
}

/** Les défauts d'une fiche, d'après les seules tâches OaSIS du métier ; une liste vide si tout va bien. */
export function checkProfile(code: string, duties: string[], profile: ProfileContent): string[] {
  // Une fiche mal formée est signalée, jamais lue telle quelle : la page planterait dessus
  const errors: string[] = []
  if (!Array.isArray(profile.tasks)) errors.push(`${code} : tasks n'est pas une liste`)
  if (!Array.isArray(profile.interventions)) errors.push(`${code} : interventions n'est pas une liste`)
  const tasks: (ProfileTask | null)[] = Array.isArray(profile.tasks) ? profile.tasks : []
  const interventions: (ProfileContent['interventions'][number] | null)[] =
    Array.isArray(profile.interventions) ? profile.interventions : []
  if (tasks.length < MIN_PROFILE_TASKS || tasks.length > MAX_PROFILE_TASKS) {
    errors.push(`${code} : ${MIN_PROFILE_TASKS} à ${MAX_PROFILE_TASKS} tâches (${tasks.length})`)
  }
  tasks.forEach((task, i) => {
    const key = `${code} tâche ${i + 1}`
    if (!isObject(task)) return errors.push(`${key} n'est pas un objet`)
    errors.push(...checkSentence(key, task), ...checkSources(key, task, duties), ...checkBadge(key, task, duties))
  })
  // Chaque tâche OaSIS, sauf les intertitres, est citée comme source d'au moins une tâche principale
  const covered = new Set(tasks.flatMap(t => (isObject(t) && Array.isArray(t.sources) ? t.sources : [])))
  duties.forEach((duty, i) => {
    if (!isHeading(duty) && !covered.has(i + 1)) {
      errors.push(`${code} : la tâche OaSIS n° ${i + 1} n'est reprise par aucune tâche principale`)
    }
  })

  if (interventions.length > MAX_INTERVENTIONS) {
    errors.push(`${code} : ${MAX_INTERVENTIONS} interventions au plus (${interventions.length})`)
  }
  const targets = new Set<number>()
  interventions.forEach((intervention, i) => {
    const key = `${code} intervention ${i + 1}`
    if (!isObject(intervention)) return errors.push(`${key} n'est pas un objet`)
    const n = intervention.task
    if (!isIndex(n, tasks.length)) errors.push(`${key} : tâche ${n} inconnue (${tasks.length} tâches)`)
    else if (tasks[n - 1]?.automatable !== true) errors.push(`${key} : la tâche ${n} n'est pas automatisable`)
    if (targets.has(n)) errors.push(`${key} : même tâche qu'une intervention précédente (${n})`)
    targets.add(n)
    if (!APPROACHES.includes(intervention.approach)) errors.push(`${key} : approach inconnue (${intervention.approach})`)
    errors.push(
      ...checkText(key, 'title', intervention.title, MAX_INTERVENTION_TITLE),
      ...checkText(key, 'how', intervention.how, MAX_HOW),
      ...checkText(key, 'human', intervention.human, MAX_INTERVENTION_HUMAN),
    )
  })
  const automatable = tasks.some(t => t?.automatable === true)
  if (automatable && interventions.length === 0) errors.push(`${code} : des tâches automatisables, mais aucune intervention`)
  if (!automatable && interventions.length > 0) errors.push(`${code} : des interventions, mais aucune tâche automatisable`)
  return errors
}

/** Ajoute des fiches rédigées : empreinte des tâches OaSIS, version de la consigne, date ; codes triés. */
export function stampProfiles(
  duties: Record<string, string[]>, file: ProfileFile, additions: Record<string, ProfileContent>, date: string,
): ProfileFile {
  const merged: Record<string, StoredProfile> = { ...file.profiles }
  for (const [code, content] of Object.entries(additions)) {
    if (!duties[code]) throw new Error(`Métier inconnu : ${code} (absent de oasis-duties.json)`)
    merged[code] = { ...content, duties_hash: tasksHash(duties[code]), prompt_version: PROFILE_PROMPT_VERSION, date }
  }
  const sorted = Object.fromEntries(Object.keys(merged).sort().map(code => [code, merged[code]]))
  return { meta: file.meta, profiles: sorted }
}

/** Les métiers sans fiche, ou dont les tâches OaSIS ont changé depuis, avec leurs tâches numérotées. */
export function profilesToDo(duties: Record<string, string[]>, file: ProfileFile): ProfileTodo[] {
  return Object.keys(duties).sort().flatMap(code => {
    const stored = file.profiles[code]
    if (stored && stored.duties_hash === tasksHash(duties[code])) return []
    return [{
      code,
      reason: stored ? 'tâches modifiées' as const : 'absente' as const,
      duties: duties[code].map((text, i) => ({ n: i + 1, text, type: classifyDuty(text) })),
    }]
  })
}

/** Les défauts du fichier de fiches ; une liste vide si tout va bien. */
export function checkProfiles(duties: Record<string, string[]>, file: ProfileFile): string[] {
  return Object.entries(file.profiles).flatMap(([code, p]) => {
    const own = duties[code]
    if (!own) return [`${code} : métier inconnu (absent de oasis-duties.json)`]
    return [
      ...checkProfile(code, own, p),
      ...(p.duties_hash === tasksHash(own) ? [] : [`${code} : tâches OaSIS modifiées depuis la fiche`]),
      ...(p.prompt_version === PROFILE_PROMPT_VERSION ? [] : [`${code} : consigne version ${p.prompt_version}`]),
    ]
  })
}
