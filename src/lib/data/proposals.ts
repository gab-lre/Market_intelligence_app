// Les propositions IA de la page Tâches : leur empreinte, ce qui reste à rédiger et leurs contrôles.
// Les propositions sont rédigées par Claude (Claude Code) d'après docs/ia/consigne-propositions.md,
// puis estampillées par scripts/propositions.mjs (commande « ajouter »). Ce fichier n'est lu que par
// ce script et par les tests (il utilise node:crypto) : l'app lit task-proposals.json directement.

import { createHash } from 'node:crypto'
import type { TaskType } from './opportunity.ts'
import type { Approach, TaskOccupation, TaskProposal, TaskRanking, TaskSummary } from './tasks.ts'

/** La version de la consigne (docs/ia/consigne-propositions.md). La changer : tout est à refaire. */
export const PROMPT_VERSION = 1
export const MAX_PROPOSAL = 200
export const MAX_HUMAN = 120
export const MAX_APPLICATION = 40
const APPROACHES: Approach[] = ['outil', 'processus', 'assistant']
const LEVELS: TaskProposal['automatable'][] = ['grande_partie', 'partie']
// Une proposition n'est jamais une consigne ni une cause (comme la fiche et le rapport)
const FORBIDDEN = /recommand|il faut|devrai(t|ent)?\b|à cause/iu
// Pas de marque : une catégorie d'outil suffit (liste non exhaustive des plus probables)
const BRANDS = /\b(QuickBooks|Sage|SAP|Oracle|Excel|Outlook|Salesforce|HubSpot|UiPath|Zapier|n8n|Power Automate|ChatGPT|Copilot|Calendly|DocuSign|SharePoint|Google|Microsoft|Gemini|Claude)\b/iu

/** Une proposition dans le fichier : son contenu, l'empreinte de ses tâches, la consigne et la date. */
export interface StoredProposal extends TaskProposal { prompt_version: number; date: string }
export type ProposalContent = Omit<TaskProposal, 'tasks_hash'>
export interface ProposalFile {
  meta: { generated_by: string; consigne: string }
  proposals: Record<string, StoredProposal>
}

export interface ProposalTodo {
  key: string; type: TaskType; label: string; code: string; name: string; family: string | null
  duties: string[]; reason: 'absente' | 'tâches modifiées'
}

/** L'empreinte des tâches données à l'IA (12 caractères) : si une tâche change, elle change. */
export const tasksHash = (duties: string[]) =>
  createHash('sha1').update(JSON.stringify(duties)).digest('hex').slice(0, 12)

/** Tous les couples tâche × métier du classement, par clé « type:code ». */
function pairs(ranking: TaskRanking): Map<string, { t: TaskSummary; o: TaskOccupation }> {
  return new Map(ranking.tasks.flatMap(t => t.occupations.map(o => [`${t.type}:${o.code}`, { t, o }] as const)))
}

/** Les couples retenus qui n'ont pas de proposition, ou dont les tâches ont changé depuis. */
export function proposalsToDo(ranking: TaskRanking, file: ProposalFile): ProposalTodo[] {
  return [...pairs(ranking)].filter(([, { o }]) => o.selected).flatMap(([key, { t, o }]) => {
    const stored = file.proposals[key]
    if (stored && stored.tasks_hash === tasksHash(o.duties)) return []
    return [{
      key, type: t.type, label: t.label, code: o.code, name: o.name, family: o.family, duties: o.duties,
      reason: stored ? 'tâches modifiées' as const : 'absente' as const,
    }]
  })
}

/** Ajoute des propositions rédigées : empreinte des tâches, version de la consigne, date ; clés triées. */
export function stampProposals(
  ranking: TaskRanking, file: ProposalFile, additions: Record<string, ProposalContent>, date: string,
): ProposalFile {
  const all = pairs(ranking)
  const merged: Record<string, StoredProposal> = { ...file.proposals }
  for (const [key, content] of Object.entries(additions)) {
    const pair = all.get(key)
    if (!pair) throw new Error(`Couple inconnu dans ce classement : ${key}`)
    merged[key] = { ...content, tasks_hash: tasksHash(pair.o.duties), prompt_version: PROMPT_VERSION, date }
  }
  const sorted = Object.fromEntries(Object.keys(merged).sort().map(key => [key, merged[key]]))
  return { meta: file.meta, proposals: sorted }
}

function checkText(key: string, field: string, text: unknown, max: number): string[] {
  if (typeof text !== 'string' || text.trim() === '') return [`${key} : ${field} est vide`]
  const errors: string[] = []
  if (text.length > max) errors.push(`${key} : ${field} dépasse ${max} caractères (${text.length})`)
  const forbidden = text.match(FORBIDDEN)
  if (forbidden) errors.push(`${key} : ${field} contient « ${forbidden[0]} »`)
  const brand = text.match(BRANDS)
  if (brand) errors.push(`${key} : ${field} cite une marque (« ${brand[0]} »)`)
  if (text.includes(':')) errors.push(`${key} : ${field} contient un deux-points`)
  return errors
}

/** Les défauts du fichier de propositions ; une liste vide si tout va bien. */
export function checkProposals(ranking: TaskRanking, file: ProposalFile): string[] {
  const all = pairs(ranking)
  return Object.entries(file.proposals).flatMap(([key, p]) => {
    const pair = all.get(key)
    if (!pair) return [`${key} : couple inconnu (le métier ne fait plus cette tâche, ou n'est plus classé)`]
    return [
      ...(APPROACHES.includes(p.approach) ? [] : [`${key} : approach inconnue (${p.approach})`]),
      ...(LEVELS.includes(p.automatable) ? [] : [`${key} : automatable inconnu (${p.automatable})`]),
      ...checkText(key, 'application', p.application, MAX_APPLICATION),
      ...checkText(key, 'proposal', p.proposal, MAX_PROPOSAL),
      ...checkText(key, 'human', p.human, MAX_HUMAN),
      ...(p.tasks_hash === tasksHash(pair.o.duties) ? [] : [`${key} : tâches modifiées depuis la proposition`]),
      ...(p.prompt_version === PROMPT_VERSION ? [] : [`${key} : consigne version ${p.prompt_version}`]),
    ]
  })
}
