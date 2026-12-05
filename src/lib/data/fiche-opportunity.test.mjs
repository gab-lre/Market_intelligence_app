// Tests de la carte Opportunité de la fiche métier (refonte « Tâches ») : les tâches regroupées
// par type, les propositions IA du métier (le fichier que lit aussi la page Tâches) et la phrase quand
// il n'en a pas. Sur les vraies tâches OaSIS et les vraies propositions.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { groupTasks, occupationOpportunity, occupationProposals, proposalNote } from './fiche-opportunity.ts'
import { classifyDuty, pickTasks } from './opportunity.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const { proposals } = read('./task-proposals.json')
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables → espaces simples

test("groupTasks : les tâches retenues regroupées par type, dans l'ordre où le type apparaît", () => {
  const tasks = pickTasks(duties['14111'])
  const groups = groupTasks(tasks)
  assert.deepEqual(groups.map(g => g.type), [...new Set(tasks.map(t => t.type))])
  assert.equal(groups.flatMap(g => g.texts).length, tasks.length)
  const saisie = groups.find(g => g.type === 'saisie')
  assert.deepEqual([saisie.label, saisie.texts.length], ['Saisie et enregistrement', 2])
  assert.deepEqual(groupTasks([]), [])
})

test("occupationProposals : les propositions du métier, dans l'ordre où ses types apparaissent dans OaSIS", () => {
  const found = occupationProposals('14101', duties['14101'], proposals)
  assert.deepEqual(found.map(p => p.type).sort(), ['demandes', 'facturation', 'planification', 'saisie'])
  const firstSeen = [...new Set(duties['14101'].map(classifyDuty).filter(Boolean))]
  assert.deepEqual(found.map(p => p.type), firstSeen.filter(t => found.some(p => p.type === t)))
  assert.equal(found[0].proposal, proposals[`${found[0].type}:14101`])
  assert.ok(found.every(p => p.label.length > 0))
  assert.deepEqual(occupationProposals('21232', duties['21232'], proposals).map(p => p.type).sort(),
    ['documents', 'programmation'])
})

test('La 1re question nomme chaque type de tâche qui a une proposition dans la 4e (tous les métiers)', () => {
  for (const code of Object.keys(duties)) {
    const named = groupTasks(pickTasks(duties[code])).map(g => g.type)
    for (const p of occupationProposals(code, duties[code], proposals)) {
      assert.ok(named.includes(p.type), `${code} : « ${p.label} » a une proposition mais n'est pas nommé`)
    }
  }
})

test("occupationProposals : rien pour une tâche que le métier ne fait plus, ni sans tâches", () => {
  const withoutSaisie = duties['14101'].filter(d => classifyDuty(d) !== 'saisie')
  assert.ok(!occupationProposals('14101', withoutSaisie, proposals).some(p => p.type === 'saisie'))
  assert.deepEqual(occupationProposals('14101', null, proposals), [])
  assert.deepEqual(occupationProposals('14111', duties['14111'], proposals), [])
})

test("proposalNote : une phrase seulement quand le métier n'a pas de proposition", () => {
  assert.equal(proposalNote('14101', 3, 4), null)
  const notes = [proposalNote('11201', 2, 0), proposalNote('14110', 0, 0), proposalNote('14111', 4, 0)]
  assert.match(plain(notes[0]), /écarté du classement des tâches/)
  assert.match(plain(notes[1]), /aucune tâche répétitive/)
  assert.match(plain(notes[2]), /aux 5 métiers qui pèsent le plus dans chaque tâche/)
  assert.match(plain(notes[2]), /au moins 5 % sur un an/)
  for (const note of notes) assert.doesNotMatch(note, / [:%]/)  // espaces insécables
})

const OCCUPATION = {
  noc21_code: '14101', is_showcase: true, dynamic_change_pct: -10, n_direct_postings: 40,
  sectors: [{ label: 'Finance and insurance', n_postings: 20, share: 0.5 }],
  scores: { overall_score: 47.4, demand_score: 50, dynamic_score: 30, tension_score: 40,
    automation_score: 99, wage_change: 2, n_postings_12m: 290 },
}

test('occupationOpportunity : les 4 réponses, avec les propositions du métier', () => {
  const opp = occupationOpportunity(OCCUPATION, 'Soutien administratif et logistique', duties['14101'], proposals)
  assert.equal(opp.family, 'Soutien administratif et logistique')
  assert.match(plain(opp.sectors), /^Finance and insurance \(50 %\)/)
  assert.match(opp.why, /recule sur un an plus que pour la plupart des métiers/)
  assert.deepEqual([opp.n12m, opp.changePct], [290, -10])
  assert.ok(opp.taskGroups.length > 0)
  assert.equal(opp.proposals.length, 4)
  assert.equal(opp.proposalNote, null)

  const clerks = occupationOpportunity({ ...OCCUPATION, noc21_code: '14111' }, null, duties['14111'], proposals)
  assert.equal(clerks.taskGroups.flatMap(g => g.texts).length, 4)
  assert.deepEqual(clerks.proposals, [])
  assert.match(plain(clerks.proposalNote), /5 métiers qui pèsent le plus/)
})

test('occupationOpportunity : une carte seulement pour un métier classé de la vitrine', () => {
  const unranked = { ...OCCUPATION, scores: { ...OCCUPATION.scores, overall_score: null } }
  assert.equal(occupationOpportunity(unranked, null, duties['14101'], proposals), null)
  assert.equal(occupationOpportunity({ ...OCCUPATION, is_showcase: false }, null, duties['14101'], proposals), null)
})
