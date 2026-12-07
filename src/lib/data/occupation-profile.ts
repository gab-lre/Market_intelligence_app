// La fiche d'un métier : ses tâches principales et les interventions possibles, rédigées par IA,
// et son signal. Les fiches sont rédigées par Claude (Claude Code) d'après docs/ia/consigne-fiches.md,
// à partir des seules tâches OaSIS du métier (oasis-duties.json), puis contrôlées et estampillées par
// scripts/fiches.mjs (fonctions dans profiles-check.ts). Le fichier commité : occupation-profiles.json.

import { trendDirection, type Approach } from './tasks.ts'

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

// ─── Ce que la fiche affiche (fonctions pures, testées dans occupation-profile.test.mjs) ───

/** Une tâche principale à l'écran : son nom, sa phrase et son badge (pas ses sources). */
export interface ProfileTaskView { name: string; description: string; automatable: boolean }
/** Une intervention à l'écran, avec le nom de la tâche qu'elle vise. */
export interface ProfileInterventionView { title: string; approach: Approach; taskName: string; how: string; human: string }
export interface OccupationProfileView { tasks: ProfileTaskView[]; interventions: ProfileInterventionView[] }

/** La fiche IA d'un métier, prête à afficher ; null s'il n'en a pas (hors de la vitrine). */
export function occupationProfile(code: string, profiles: Record<string, ProfileContent>): OccupationProfileView | null {
  const p = profiles[code]
  if (!p) return null
  return {
    tasks: p.tasks.map(t => ({ name: t.name, description: t.description, automatable: t.automatable })),
    interventions: p.interventions.map(i => ({
      title: i.title, approach: i.approach, taskName: p.tasks[i.task - 1]?.name ?? '', how: i.how, human: i.human,
    })),
  }
}

export type SignalLevel = 'fort' | 'moyen' | 'faible'
export interface OccupationSignal { level: SignalLevel; sentence: string }

// Le score Demande est un rang centile parmi les métiers notés : à partir de 67, le métier a plus
// d'offres que les 2 tiers des autres ; jusqu'à 33, les 2 tiers des autres en ont plus que lui.
export const STRONG_DEMAND = 67
export const WEAK_DEMAND = 33
const NBSP = ' '

/** Le niveau de la demande d'après le score Demande, arrondi comme sur sa carte (66,8 s'affiche 67 :
 *  fort) ; null sans score. */
export function signalLevel(demandScore: number | null): SignalLevel | null {
  if (demandScore === null) return null
  const shown = Math.round(demandScore)
  return shown >= STRONG_DEMAND ? 'fort' : shown <= WEAK_DEMAND ? 'faible' : 'moyen'
}

const LEVEL_SENTENCE: Record<SignalLevel, string> = {
  fort: `Demande forte${NBSP}: ce métier a plus d'offres sur 12 mois que les 2 tiers des métiers notés.`,
  moyen: `Demande moyenne${NBSP}: ce métier est dans le tiers du milieu des métiers notés, selon ses offres sur 12 mois.`,
  faible: `Demande faible${NBSP}: ce métier a moins d'offres sur 12 mois que les 2 tiers des métiers notés.`,
}
const TREND_SENTENCE = {
  hausse: 'Sa part des offres monte sur un an.',
  stable: 'Sa part des offres est stable sur un an.',
  recul: 'Sa part des offres recule sur un an.',
}

/** Le signal en mots, sans chiffre (les chiffres sont dans les cartes de score) : le niveau de la
 *  demande, puis le sens de la part des offres sur un an (stable entre −5 % et +5 %, trendDirection). */
export function signalSentence(level: SignalLevel, changePct: number | null): string {
  const trend = trendDirection(changePct)
  return trend ? `${LEVEL_SENTENCE[level]} ${TREND_SENTENCE[trend]}` : LEVEL_SENTENCE[level]
}

/** Le signal d'un métier : son niveau et sa phrase ; null sans score Demande. */
export function occupationSignal(demandScore: number | null, changePct: number | null): OccupationSignal | null {
  const level = signalLevel(demandScore)
  return level ? { level, sentence: signalSentence(level, changePct) } : null
}
