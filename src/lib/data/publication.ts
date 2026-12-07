// Les outils partagés par le script des fiches (scripts/fiches.mjs) et ses contrôles (profiles-check.ts) :
// l'empreinte des tâches OaSIS données à l'IA, les défauts d'un texte rédigé par IA et la lecture de la
// dernière publication (data/publish). Ce fichier n'est lu que par le script et par les tests (il utilise
// node:crypto) : l'app lit occupation-profiles.json directement. Testé dans publication.test.mjs.

import { createHash } from 'node:crypto'
import type { TaskOccupationInput } from './tasks.ts'

// Un texte rédigé par IA n'est jamais une consigne ni une cause (comme le rapport)
const FORBIDDEN = /recommand|il faut|devrai(t|ent)?\b|à cause/iu
// Pas de marque : une catégorie d'outil suffit (liste non exhaustive des plus probables)
const BRANDS = /\b(QuickBooks|Sage|SAP|Oracle|Excel|Outlook|Salesforce|HubSpot|UiPath|Zapier|n8n|Power Automate|ChatGPT|Copilot|Calendly|DocuSign|SharePoint|Google|Microsoft|Gemini|Claude)\b/iu

/** L'empreinte des tâches données à l'IA (12 caractères) : si une tâche change, elle change. */
export const tasksHash = (duties: string[]) =>
  createHash('sha1').update(JSON.stringify(duties)).digest('hex').slice(0, 12)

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
 *  Dynamique (transform.ts). Sans les secteurs, dont le script des fiches n'a pas besoin. */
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
