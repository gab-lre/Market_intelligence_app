// La fiche d'un métier rédigée par IA : ses tâches principales et les interventions possibles.
// Rédigée par Claude (Claude Code) d'après docs/ia/consigne-fiches.md, à partir des seules tâches
// OaSIS du métier (oasis-duties.json), puis contrôlée et estampillée par scripts/fiches.mjs
// (fonctions dans profiles-check.ts). Le fichier commité : occupation-profiles.json.

import type { Approach } from './tasks.ts'

/** Une tâche principale : un nom court, une phrase au présent, les tâches OaSIS d'où elle vient. */
export interface ProfileTask {
  name: string
  description: string
  /** Les numéros (à partir de 1) des tâches OaSIS du métier qu'elle reprend. */
  sources: number[]
  /** Répétitive : permis seulement si l'une de ses sources a un type selon la règle (classifyDuty). */
  automatable: boolean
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
