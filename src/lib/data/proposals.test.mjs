// Tests des propositions IA (refonte « Tâches ») : l'empreinte des tâches, la liste de ce qui
// reste à rédiger, les contrôles et le fichier commité (task-proposals.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  PROMPT_VERSION, checkProposals, proposalsToDo, stampProposals, tasksHash,
} from './proposals.ts'
import { buildTaskRanking, editionTaskOccupations } from './tasks.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const ranking = buildTaskRanking(editionTaskOccupations(read('./report-edition.json')), duties, {})
const committed = read('./task-proposals.json')

const CONTENT = {
  approach: 'outil', application: 'Logiciel comptable', automatable: 'grande_partie',
  proposal: 'Lire les factures reçues et les saisir dans le logiciel comptable, avec un contrôle des montants.',
  human: 'Les factures illisibles ou contestées, et la validation finale.',
}
const EMPTY = { meta: committed.meta, proposals: {} }
const stamped = (additions, file = EMPTY) => stampProposals(ranking, file, additions, '2026-12-05')

test('tasksHash : 12 caractères, la même empreinte pour les mêmes tâches, une autre si une tâche change', () => {
  const tasks = ['saisir les données', 'vérifier les factures']
  assert.match(tasksHash(tasks), /^[0-9a-f]{12}$/)
  assert.equal(tasksHash(tasks), tasksHash([...tasks]))
  assert.notEqual(tasksHash(tasks), tasksHash(['saisir les données', 'vérifier des factures']))
})

test('stampProposals : ajoute l\'empreinte, la version de la consigne et la date, clés triées', () => {
  const file = stamped({ 'saisie:14111': CONTENT, 'documents:12200': CONTENT })
  assert.deepEqual(Object.keys(file.proposals), ['documents:12200', 'saisie:14111'])
  const line = ranking.tasks.find(t => t.type === 'saisie').occupations.find(o => o.code === '14111')
  assert.deepEqual(file.proposals['saisie:14111'], {
    ...CONTENT, tasks_hash: tasksHash(line.duties), prompt_version: PROMPT_VERSION, date: '2026-12-05' })
  assert.throws(() => stamped({ 'saisie:99999': CONTENT }), /saisie:99999/)  // couple inconnu
})

test('proposalsToDo : les couples retenus sans proposition, ou dont les tâches ont changé', () => {
  const all = proposalsToDo(ranking, EMPTY)
  assert.equal(all.length, 55)
  assert.ok(all.every(t => t.reason === 'absente' && t.duties.length > 0 && t.name && t.label))
  const one = stamped({ 'saisie:14101': CONTENT })
  assert.equal(proposalsToDo(ranking, one).length, 54)
  one.proposals['saisie:14101'].tasks_hash = '000000000000'
  assert.deepEqual(proposalsToDo(ranking, one).filter(t => t.key === 'saisie:14101').map(t => t.reason),
    ['tâches modifiées'])
})

test('checkProposals : une proposition valide passe, chaque défaut est signalé', () => {
  assert.deepEqual(checkProposals(ranking, stamped({ 'saisie:14101': CONTENT })), [])
  const bad = (change, key = 'saisie:14101') => {
    const file = stamped({ [key]: CONTENT })
    Object.assign(file.proposals[key], change)
    return checkProposals(ranking, file).join(' | ')
  }
  assert.match(bad({ approach: 'magie' }), /approach/)
  assert.match(bad({ automatable: 'tout' }), /automatable/)
  assert.match(bad({ proposal: 'x'.repeat(201) }), /proposal.*200/)
  assert.match(bad({ human: 'x'.repeat(121) }), /human.*120/)
  assert.match(bad({ application: '' }), /application/)
  assert.match(bad({ proposal: 'Il est recommandé de tout automatiser.' }), /recommand/)
  assert.match(bad({ human: 'Le choix devrait rester humain.' }), /devrait/)
  assert.match(bad({ application: 'QuickBooks' }), /marque/)
  assert.match(bad({ proposal: 'Automatiser : la saisie.' }), /deux-points/)
  assert.match(bad({ tasks_hash: '000000000000' }), /tâches modifiées/)
  const orphan = stamped({ 'saisie:14101': CONTENT })
  orphan.proposals['saisie:99999'] = orphan.proposals['saisie:14101']
  assert.match(checkProposals(ranking, orphan).join(' | '), /saisie:99999/)
})

test('task-proposals.json : chaque couple retenu a sa proposition, et toutes passent les contrôles', () => {
  assert.deepEqual(checkProposals(ranking, committed), [])
  assert.deepEqual(proposalsToDo(ranking, committed).map(t => t.key), [])
  assert.equal(Object.keys(committed.proposals).length, 55)
})

test('la consigne versionnée porte la version des propositions', () => {
  const consigne = readFileSync(new URL('../../../docs/ia/consigne-propositions.md', import.meta.url), 'utf-8')
  assert.match(consigne, new RegExp(`Version ${PROMPT_VERSION}\\b`))
  assert.ok(Object.values(committed.proposals).every(p => p.prompt_version === PROMPT_VERSION))
})
