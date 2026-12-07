// Les propositions IA de la page Tâches : leur empreinte, ce qui reste à rédiger et leurs contrôles.
// Les propositions sont rédigées par Claude (Claude Code) d'après docs/ia/consigne-propositions.md,
// puis estampillées par scripts/propositions.mjs (commande « ajouter »). Ce fichier n'est lu que par
// ce script et par les tests (il utilise node:crypto) : l'app lit task-proposals.json directement.
// Une proposition ne dépend que des tâches OaSIS du métier ; ce qui reste à rédiger dépend du
// classement, que le script lit dans la dernière publication (data/publish), comme la page Tâches.

import { createHash } from 'node:crypto'
import { TASK_RULES, type TaskType } from './opportunity.ts'
import {
  dutiesOfType, type Approach, type TaskOccupation, type TaskOccupationInput, type TaskProposal, type TaskRanking,
  type TaskSummary,
} from './tasks.ts'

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

/** Les tâches OaSIS d'un couple « type:code » : vide si le métier ne fait pas cette tâche. */
function pairDuties(duties: Record<string, string[]>, key: string): string[] {
  const [type, code] = key.split(':')
  const rule = TASK_RULES.find(r => r.type === type)
  return rule ? dutiesOfType(duties[code] ?? [], rule.type) : []
}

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
  duties: Record<string, string[]>, file: ProposalFile, additions: Record<string, ProposalContent>, date: string,
): ProposalFile {
  const merged: Record<string, StoredProposal> = { ...file.proposals }
  for (const [key, content] of Object.entries(additions)) {
    const own = pairDuties(duties, key)
    if (own.length === 0) throw new Error(`Couple inconnu : ${key} (le métier ne fait pas cette tâche dans OaSIS)`)
    merged[key] = { ...content, tasks_hash: tasksHash(own), prompt_version: PROMPT_VERSION, date }
  }
  const sorted = Object.fromEntries(Object.keys(merged).sort().map(key => [key, merged[key]]))
  return { meta: file.meta, proposals: sorted }
}

/** Les défauts d'un texte rédigé par IA : vide, trop long, mot interdit, marque ou deux-points. */
export function checkText(key: string, field: string, text: unknown, max: number): string[] {
  if (typeof text !== 'string' || text.trim() === '') return [`${key} : ${field} est vide`]
  const errors: string[] = []
  if (text.length > max) errors.push(`${key} : ${field} dépasse ${max} caractères (${text.length})`)
  const forbidden = text.match(FORBIDDEN)
  if (forbidden) errors.push(`${key} : ${field} contient « ${forbidden[0].toLowerCase()} »`)
  const brand = text.match(BRANDS)
  if (brand) errors.push(`${key} : ${field} cite une marque (« ${brand[0]} »)`)
  if (text.includes(':')) errors.push(`${key} : ${field} contient un deux-points`)
  return errors
}

/** Les défauts du fichier de propositions ; une liste vide si tout va bien. */
export function checkProposals(duties: Record<string, string[]>, file: ProposalFile): string[] {
  return Object.entries(file.proposals).flatMap(([key, p]) => {
    const own = pairDuties(duties, key)
    if (own.length === 0) return [`${key} : couple inconnu (le métier ne fait pas cette tâche dans OaSIS)`]
    return [
      ...(APPROACHES.includes(p.approach) ? [] : [`${key} : approach inconnue (${p.approach})`]),
      ...(LEVELS.includes(p.automatable) ? [] : [`${key} : automatable inconnu (${p.automatable})`]),
      ...checkText(key, 'application', p.application, MAX_APPLICATION),
      ...checkText(key, 'proposal', p.proposal, MAX_PROPOSAL),
      ...checkText(key, 'human', p.human, MAX_HUMAN),
      ...(p.tasks_hash === tasksHash(own) ? [] : [`${key} : tâches modifiées depuis la proposition`]),
      ...(p.prompt_version === PROMPT_VERSION ? [] : [`${key} : consigne version ${p.prompt_version}`]),
    ]
  })
}

/** Un CSV écrit par DuckDB (une ligne d'en-tête, des guillemets autour d'un champ qui contient une
 *  virgule, un guillemet doublé dans un champ) : un objet par ligne, les valeurs en texte. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted && c === '"' && text[i + 1] === '"') {  // un guillemet doublé dans un champ
      field += '"'
      i++
    } else if (c === '"') {
      quoted = !quoted
    } else if (quoted || (c !== ',' && c !== '\n' && c !== '\r')) {
      field += c
    } else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      rows.push([...row, field])
      row = []
      field = ''
    }
  }
  if (field !== '' || row.length > 0) rows.push([...row, field])
  const [header = [], ...body] = rows
  return body.map(r => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))
}

type CsvRow = Record<string, string>
/** Les 4 tables de la publication dont le classement a besoin (data/publish/*.csv). */
export interface PublicationTables { scores: CsvRow[]; occupations: CsvRow[]; families: CsvRow[]; taskFamilies: CsvRow[] }

/** La vitrine de la dernière publication (data/publish, écrit par publish.py --dry-run), lue comme
 *  l'app la lit dans Supabase : version « unique », is_showcase, l'évolution de la part tirée de la
 *  Dynamique (transform.ts). Sans les secteurs, dont « a-faire » n'a pas besoin. */
export function publicationTaskOccupations(t: PublicationTables): TaskOccupationInput[] {
  const num = (v: string | undefined) => (v === undefined || v === '' ? null : Number(v))
  const names = new Map(t.occupations.map(o => [o.noc21_code, o.noc21_name]))
  const labels = new Map(t.taskFamilies.map(f => [f.family_code, f.family_label]))
  const families = new Map(t.families.map(f => [f.noc21_code, labels.get(f.family_code) ?? null]))
  return t.scores.filter(s => s.version === 'unique' && s.is_showcase === 'true').map(s => {
    const ratio = num(s.dynamic_ratio)
    return {
      code: s.noc21_code, name: names.get(s.noc21_code) ?? s.noc21_code, family: families.get(s.noc21_code) ?? null,
      n12m: num(s.n_postings_12m) ?? 0, nPrev3m: num(s.n_postings_prev_3m),
      changePct: ratio === null ? null : (ratio - 1) * 100,
      ranked: num(s.overall_score) !== null, nDirect: 0, sectors: [],
    }
  })
}
