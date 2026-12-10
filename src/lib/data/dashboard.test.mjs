// Tests des blocs du tableau de bord (étape 11l) : le graphique Demande × évolution et le résumé
// des interventions des fiches.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DASHBOARD_EXAMPLE, summarizeInterventions, toDemandPoints } from './dashboard.ts'

const occ = (code, postings, change) => ({
  noc21_code: code, noc21_name: `Métier ${code}`, scores: { n_postings_12m: postings }, dynamic_change_pct: change,
})

test('toDemandPoints : un point par métier qui a des offres et une évolution', () => {
  const result = toDemandPoints([occ('1', 5000, 12.5), occ('2', 800, -4), occ('3', 300, null)], {})
  assert.deepEqual(result.points, [
    { code: '1', name: 'Métier 1', postings: 5000, changePct: 12.5 },
    { code: '2', name: 'Métier 2', postings: 800, changePct: -4 },
  ])
  assert.equal(result.medianPostings, 2900)  // médiane des 2 points placés : (5000 + 800) / 2
})

test('toDemandPoints : médiane d\'un nombre impair de points, et sans point', () => {
  assert.equal(toDemandPoints([occ('1', 5000, 1), occ('2', 800, 1), occ('3', 1200, 1)], {}).medianPostings, 1200)
  assert.equal(toDemandPoints([], {}).medianPostings, null)
})

test('toDemandPoints : un métier écarté ou sans offres n\'est pas placé', () => {
  const result = toDemandPoints([occ('1', 5000, 3), occ('9', 4000, 8), occ('4', 0, 2), occ('5', null, 2)], { 9: 'code à vérifier' })
  assert.deepEqual(result.points.map(p => p.code), ['1'])
})

const intervention = (title, approach, task = 1) => ({ title, approach, task, how: `Comment ${title}`, human: `Humain ${title}` })
const profile = (interventions) => ({
  tasks: [{ name: 'Tâche A', description: '', sources: [1] }, { name: 'Tâche B', description: '', sources: [2] }],
  interventions,
})

test('summarizeInterventions : les comptes par approche, dans un ordre fixe', () => {
  const profiles = {
    1: profile([intervention('X', 'outil'), intervention('Y', 'assistant')]),
    2: profile([intervention('Z', 'outil'), intervention('W', 'processus', 2)]),
  }
  const result = summarizeInterventions([occ('1'), occ('2')], profiles, {})
  assert.equal(result.nProfiles, 2)
  assert.equal(result.nInterventions, 4)
  assert.deepEqual(result.byApproach, [
    { approach: 'outil', count: 2 }, { approach: 'processus', count: 1 }, { approach: 'assistant', count: 1 },
  ])
})

test("summarizeInterventions : l'exemple choisi, avec son métier et sa tâche ; hors liste ou écarté, aucun", () => {
  const profiles = { 2: profile([intervention('Z', 'processus', 2), intervention('W', 'outil')]), 9: profile([intervention('E', 'outil')]) }
  const result = summarizeInterventions([occ('9'), occ('1'), occ('2')], profiles, { 9: 'code à vérifier' }, { code: '2', title: 'Z' })
  assert.deepEqual(result.example, {
    code: '2', name: 'Métier 2', title: 'Z', approach: 'processus', taskName: 'Tâche B', how: 'Comment Z', human: 'Humain Z',
  })
  // Les fiches des métiers écartés ou hors de la liste ne sont pas comptées
  assert.equal(result.nProfiles, 1)
  assert.equal(result.nInterventions, 2)
  assert.equal(summarizeInterventions([occ('9')], profiles, { 9: 'x' }, { code: '9', title: 'E' }).example, null)
  assert.equal(summarizeInterventions([occ('2')], profiles, {}, { code: '2', title: 'Inconnu' }).example, null)
})

test("DASHBOARD_EXAMPLE : l'exemple du tableau de bord est bien dans les fiches", () => {
  const { profiles } = JSON.parse(readFileSync(new URL('./occupation-profiles.json', import.meta.url), 'utf-8'))
  const { code, title } = DASHBOARD_EXAMPLE
  assert.ok(profiles[code]?.interventions.some(i => i.title === title), `${code} « ${title} » absent : choisir un autre exemple`)
})

test('summarizeInterventions : sans fiche, aucun exemple', () => {
  const result = summarizeInterventions([occ('1')], {}, {})
  assert.equal(result.example, null)
  assert.equal(result.nInterventions, 0)
})
