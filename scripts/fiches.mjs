// Les fiches métier rédigées par IA : tâches principales et interventions (docs/ia/consigne-fiches.md).
//   npm run fiches -- a-faire            les métiers de la vitrine sans fiche (blocs d'entrée)
//   npm run fiches -- ajouter <f.json>   contrôle des fiches rédigées, puis les ajoute
//   npm run fiches -- verifier           contrôle occupation-profiles.json
// « a-faire » lit le nom et le domaine des métiers dans la dernière publication (data/publish, écrit
// par python pipeline/publish.py --dry-run). « ajouter » et « verifier » ne dépendent que des tâches
// OaSIS (oasis-duties.json). Aucune dépendance, aucun appel réseau.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TASK_RULES } from '../src/lib/data/opportunity.ts'
import { checkProfiles, profilesToDo, stampProfiles } from '../src/lib/data/profiles-check.ts'
import { parseCsv, publicationTaskOccupations } from '../src/lib/data/publication.ts'

const DATA = new URL('../src/lib/data/', import.meta.url)
const PUBLISH = new URL('../data/publish/', import.meta.url)
const PROFILES = new URL('occupation-profiles.json', DATA)
const read = url => JSON.parse(readFileSync(url, 'utf-8'))

const { duties } = read(new URL('oasis-duties.json', DATA))
const file = read(PROFILES)
const labels = new Map(TASK_RULES.map(r => [r.type, r.label]))

function verify(current) {
  const errors = checkProfiles(duties, current)
  for (const error of errors) console.error(`✗ ${error}`)
  console.log(errors.length === 0
    ? `✓ ${Object.keys(current.profiles).length} fiches, aucune erreur.`
    : `${errors.length} erreur(s).`)
  return errors.length === 0
}

/** Le nom et le domaine des métiers de la vitrine dans la dernière publication, ou null si elle manque. */
function publicationNames() {
  const csv = name => parseCsv(readFileSync(new URL(`${name}.csv`, PUBLISH), 'utf-8'))
  try {
    const tables = { scores: csv('mi_occupation_scores'), occupations: csv('mi_occupations'),
      families: csv('mi_occupation_families'), taskFamilies: csv('mi_task_families') }
    return new Map(publicationTaskOccupations(tables).map(o => [o.code, o]))
  } catch {
    console.error('data/publish manque : lance d\'abord python pipeline/publish.py --dry-run.')
    return null
  }
}

const [command, path] = process.argv.slice(2)
if (command === 'a-faire') {
  const names = publicationNames()
  const todo = names ? profilesToDo(duties, file) : []
  if (names && todo.length === 0) console.log('Rien à faire : chaque métier de la vitrine a sa fiche.')
  for (const t of todo) {
    const o = names.get(t.code)
    console.log(`\n## ${t.code} (${t.reason})`)
    console.log(`Métier : ${o?.name ?? t.code}, domaine : ${o?.family ?? 'aucun'}`)
    for (const d of t.duties) console.log(`${d.n}. ${d.text} [${d.type ? labels.get(d.type) : '—'}]`)
  }
  if (todo.length > 0) console.log(`\n${todo.length} métier(s) à traiter avec la consigne.`)
  process.exitCode = names ? 0 : 2
} else if (command === 'ajouter' && path) {
  const date = new Date().toISOString().slice(0, 10)
  const updated = stampProfiles(duties, file, read(resolve(path)), date)
  // Le fichier commité ne change que si tout passe : une fiche refusée n'y entre pas
  if (verify(updated)) writeFileSync(PROFILES, `${JSON.stringify(updated, null, 2)}\n`)
  else process.exitCode = 1
} else if (command === 'verifier') {
  const missing = profilesToDo(duties, file).map(t => t.code)
  if (missing.length > 0) console.error(`✗ ${missing.length} métier(s) sans fiche à jour : ${missing.join(', ')}`)
  process.exitCode = verify(file) && missing.length === 0 ? 0 : 1
} else {
  console.error('Usage : npm run fiches -- a-faire | ajouter <fichier.json> | verifier')
  process.exitCode = 2
}
