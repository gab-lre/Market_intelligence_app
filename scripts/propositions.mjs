// Les propositions IA de la page Tâches (docs/ia/consigne-propositions.md).
//   npm run propositions -- a-faire            les couples retenus sans proposition (blocs d'entrée)
//   npm run propositions -- ajouter <f.json>   contrôle des propositions rédigées, puis les ajoute
//   npm run propositions -- verifier           contrôle task-proposals.json
// « a-faire » classe les tâches d'après la dernière publication (data/publish, écrit par
// python pipeline/publish.py --dry-run), comme la page Tâches les classe d'après Supabase.
// « ajouter » et « verifier » ne dépendent que des tâches OaSIS (oasis-duties.json).
// Aucune dépendance, aucun appel réseau.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  checkProposals, parseCsv, proposalsToDo, publicationTaskOccupations, stampProposals,
} from '../src/lib/data/proposals.ts'
import { buildTaskRanking } from '../src/lib/data/tasks.ts'

const DATA = new URL('../src/lib/data/', import.meta.url)
const PUBLISH = new URL('../data/publish/', import.meta.url)
const PROPOSALS = new URL('task-proposals.json', DATA)
const read = url => JSON.parse(readFileSync(url, 'utf-8'))

const { duties } = read(new URL('oasis-duties.json', DATA))
const file = read(PROPOSALS)

function verify(current) {
  const errors = checkProposals(duties, current)
  for (const error of errors) console.error(`✗ ${error}`)
  console.log(errors.length === 0
    ? `✓ ${Object.keys(current.proposals).length} propositions, aucune erreur.`
    : `${errors.length} erreur(s).`)
  return errors.length === 0
}

/** Le classement des tâches de la dernière publication, ou null si data/publish manque. */
function publicationRanking() {
  const csv = name => parseCsv(readFileSync(new URL(`${name}.csv`, PUBLISH), 'utf-8'))
  let tables
  try {
    tables = { scores: csv('mi_occupation_scores'), occupations: csv('mi_occupations'),
      families: csv('mi_occupation_families'), taskFamilies: csv('mi_task_families') }
    const [p] = csv('mi_publication')
    console.log(`Publication lue : data/publish (offres de ${p.first_month} à ${p.last_month}, ` +
      `écrite le ${p.published_at.slice(0, 10)}).`)
  } catch {
    console.error('data/publish manque : lance d\'abord python pipeline/publish.py --dry-run.')
    return null
  }
  return buildTaskRanking(publicationTaskOccupations(tables), duties, {})
}

const [command, path] = process.argv.slice(2)
if (command === 'a-faire') {
  const ranking = publicationRanking()
  const todo = ranking ? proposalsToDo(ranking, file) : []
  if (ranking && todo.length === 0) console.log('Rien à faire : chaque couple retenu a sa proposition.')
  for (const t of todo) {
    console.log(`\n## ${t.key} (${t.reason})`)
    console.log(`Métier : ${t.name} (${t.code}), domaine : ${t.family ?? 'aucun'}`)
    console.log(`Type de tâche : ${t.label}`)
    for (const duty of t.duties) console.log(`- ${duty}`)
  }
  if (todo.length > 0) console.log(`\n${todo.length} couple(s) à traiter avec la consigne.`)
  process.exitCode = ranking ? 0 : 2
} else if (command === 'ajouter' && path) {
  const date = new Date().toISOString().slice(0, 10)
  const updated = stampProposals(duties, file, read(resolve(path)), date)
  // Le fichier commité ne change que si tout passe : une proposition refusée n'y entre pas
  if (verify(updated)) writeFileSync(PROPOSALS, `${JSON.stringify(updated, null, 2)}\n`)
  else process.exitCode = 1
} else if (command === 'verifier') {
  process.exitCode = verify(file) ? 0 : 1
} else {
  console.error('Usage : npm run propositions -- a-faire | ajouter <fichier.json> | verifier')
  process.exitCode = 2
}
