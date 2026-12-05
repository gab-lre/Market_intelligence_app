// Tests des propositions IA (refonte « Tâches ») : l'empreinte des tâches, la liste de ce qui
// reste à rédiger, les contrôles, le fichier commité (task-proposals.json) et la lecture de la
// dernière publication (data/publish, pour « a-faire »).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  PROMPT_VERSION, checkProposals, parseCsv, proposalsToDo, publicationTaskOccupations, stampProposals, tasksHash,
} from './proposals.ts'
import { buildTaskRanking, dutiesOfType, editionTaskOccupations } from './tasks.ts'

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
const stamped = (additions, file = EMPTY) => stampProposals(duties, file, additions, '2026-12-05')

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
  assert.deepEqual(checkProposals(duties, stamped({ 'saisie:14101': CONTENT })), [])
  const bad = (change, key = 'saisie:14101') => {
    const file = stamped({ [key]: CONTENT })
    Object.assign(file.proposals[key], change)
    return checkProposals(duties, file).join(' | ')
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
  assert.match(checkProposals(duties, orphan).join(' | '), /saisie:99999/)
})

test('checkProposals et stampProposals ne dépendent pas du classement : il suffit que le métier fasse la tâche', () => {
  // 13112 fait des documents mais n'est pas retenu dans l'édition : la publication suivante peut le retenir
  const documents = ranking.tasks.find(t => t.type === 'documents').occupations.find(o => o.code === '13112')
  assert.equal(documents.selected, false)
  assert.deepEqual(checkProposals(duties, stamped({ 'documents:13112': CONTENT })), [])
  // 14111 ne fait aucune tâche de programmation : le couple n'existe pas
  assert.equal(dutiesOfType(duties['14111'], 'programmation').length, 0)
  assert.throws(() => stamped({ 'programmation:14111': CONTENT }), /programmation:14111/)
})

test('task-proposals.json : chaque couple retenu a sa proposition, et toutes passent les contrôles', () => {
  assert.deepEqual(checkProposals(duties, committed), [])
  assert.deepEqual(proposalsToDo(ranking, committed).map(t => t.key), [])
  assert.equal(Object.keys(committed.proposals).length, 55)
})

test('la consigne versionnée porte la version des propositions', () => {
  const consigne = readFileSync(new URL('../../../docs/ia/consigne-propositions.md', import.meta.url), 'utf-8')
  assert.match(consigne, new RegExp(`Version ${PROMPT_VERSION}\\b`))
  assert.ok(Object.values(committed.proposals).every(p => p.prompt_version === PROMPT_VERSION))
})

test('parseCsv : les en-têtes, les champs entre guillemets (virgules, guillemets doublés) et les champs vides', () => {
  const text = 'code,name,ratio\n41,"Droit, enseignement",0.86\n42,"Le ""bureau""",\n'
  assert.deepEqual(parseCsv(text), [
    { code: '41', name: 'Droit, enseignement', ratio: '0.86' },
    { code: '42', name: 'Le "bureau"', ratio: '' },
  ])
})

test("publicationTaskOccupations : la vitrine de la publication (version unique), comme la lit l'app", () => {
  const scores = [
    { noc21_code: '14111', version: 'unique', is_showcase: 'true', n_postings_12m: '1383', n_postings_prev_3m: '400',
      dynamic_ratio: '0.75', overall_score: '61.2' },
    { noc21_code: '14111', version: 'all', is_showcase: 'true', n_postings_12m: '9999', n_postings_prev_3m: '1',
      dynamic_ratio: '2', overall_score: '1' },
    { noc21_code: '14110', version: 'unique', is_showcase: 'true', n_postings_12m: '120', n_postings_prev_3m: '',
      dynamic_ratio: '', overall_score: '' },
    { noc21_code: '99999', version: 'unique', is_showcase: 'false', n_postings_12m: '5', n_postings_prev_3m: '1',
      dynamic_ratio: '1', overall_score: '50' },
  ]
  const occupations = [{ noc21_code: '14111', noc21_name: 'Data entry clerks' },
    { noc21_code: '14110', noc21_name: 'General office clerks' }]
  const families = [{ noc21_code: '14111', family_code: '141' }]
  const taskFamilies = [{ family_code: '141', family_label: 'Soutien administratif et logistique' }]
  const result = publicationTaskOccupations({ scores, occupations, families, taskFamilies })
  assert.equal(result.length, 2)
  const [entry, unranked] = result
  assert.deepEqual({ ...entry, changePct: undefined }, { code: '14111', name: 'Data entry clerks',
    family: 'Soutien administratif et logistique', n12m: 1383, nPrev3m: 400, changePct: undefined, ranked: true,
    nDirect: 0, sectors: [] })
  assert.ok(Math.abs(entry.changePct - -25) < 1e-9)  // (0,75 − 1) × 100, comme transform.ts
  assert.deepEqual(unranked, { code: '14110', name: 'General office clerks', family: null, n12m: 120,
    nPrev3m: null, changePct: null, ranked: false, nDirect: 0, sectors: [] })
})
