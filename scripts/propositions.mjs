// Les propositions IA de la page Tâches (docs/ia/consigne-propositions.md).
//   npm run propositions -- a-faire            les couples retenus sans proposition (blocs d'entrée)
//   npm run propositions -- ajouter <f.json>   ajoute des propositions rédigées, puis les contrôle
//   npm run propositions -- verifier           contrôle task-proposals.json
// Le classement est celui de l'édition (src/lib/data/report-edition.json) : c'est elle que le
// pipeline régénère à chaque publication. Aucune dépendance, aucun appel réseau.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkProposals, proposalsToDo, stampProposals } from '../src/lib/data/proposals.ts'
import { buildTaskRanking, editionTaskOccupations } from '../src/lib/data/tasks.ts'

const DATA = new URL('../src/lib/data/', import.meta.url)
const PROPOSALS = new URL('task-proposals.json', DATA)
const read = url => JSON.parse(readFileSync(url, 'utf-8'))

const { duties } = read(new URL('oasis-duties.json', DATA))
const ranking = buildTaskRanking(editionTaskOccupations(read(new URL('report-edition.json', DATA))), duties, {})
const file = read(PROPOSALS)

function verify(current) {
  const errors = checkProposals(ranking, current)
  for (const error of errors) console.error(`✗ ${error}`)
  console.log(errors.length === 0
    ? `✓ ${Object.keys(current.proposals).length} propositions, aucune erreur.`
    : `${errors.length} erreur(s).`)
  return errors.length === 0
}

const [command, path] = process.argv.slice(2)
if (command === 'a-faire') {
  const todo = proposalsToDo(ranking, file)
  if (todo.length === 0) console.log('Rien à faire : chaque couple retenu a sa proposition.')
  for (const t of todo) {
    console.log(`\n## ${t.key} (${t.reason})`)
    console.log(`Métier : ${t.name} (${t.code}), domaine : ${t.family ?? 'aucun'}`)
    console.log(`Type de tâche : ${t.label}`)
    for (const duty of t.duties) console.log(`- ${duty}`)
  }
  if (todo.length > 0) console.log(`\n${todo.length} couple(s) à traiter avec la consigne.`)
} else if (command === 'ajouter' && path) {
  const date = new Date().toISOString().slice(0, 10)
  const updated = stampProposals(ranking, file, read(resolve(path)), date)
  writeFileSync(PROPOSALS, `${JSON.stringify(updated, null, 2)}\n`)
  process.exitCode = verify(updated) ? 0 : 1
} else if (command === 'verifier') {
  process.exitCode = verify(file) ? 0 : 1
} else {
  console.error('Usage : npm run propositions -- a-faire | ajouter <fichier.json> | verifier')
  process.exitCode = 2
}
