// Tests de la règle tâche → type, des intertitres et de la mise en forme d'une tâche OaSIS.
// Les tâches sont les vraies (oasis-duties.json, écrit par pipeline/duties.py).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { TASK_RULES, classifyDuty, formatDuty, isHeading } from './opportunity.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const edition = read('./report-edition.json')

test('classifyDuty : les tâches des Data entry clerks (14111)', () => {
  assert.deepEqual(duties['14111'].map(classifyDuty),
    ['saisie', 'saisie', 'donnees', 'verification', null, null])
})

test('classifyDuty : une tâche de jugement ou un intertitre n\'ont pas de type', () => {
  assert.equal(classifyDuty('superviser et coordonner le travail des commis qui saisissent les données'), null)
  assert.equal(classifyDuty('peuvent superviser, au besoin, des commis à la facturation'), null)
  assert.equal(classifyDuty('Les agents aux achats'), null)
})

test("isHeading : chaque tâche OaSIS qui commence par « Les » est un intertitre, même longue (92101 n° 12)", () => {
  const all = Object.values(duties).flat()
  const headings = all.filter(isHeading)
  assert.deepEqual(headings, all.filter(d => d.startsWith('Les ')))
  assert.equal(headings.length, 9)
  assert.ok(isHeading('Les opérateurs d\'installations du traitement des déchets liquides'))
  assert.equal(isHeading('accueillent les visiteurs'), false)
})

test('classifyDuty : un mot-clé doit commencer un mot (recommander ≠ commander, code de déontologie ≠ code)', () => {
  assert.equal(classifyDuty('commander des fournitures de bureau'), 'commandes')
  assert.equal(classifyDuty('proposer des placements et recommander des produits'), null)
  assert.equal(classifyDuty('examiner les manquements éventuels au code de déontologie'), null)
  assert.equal(classifyDuty('tester et corriger les codes d\'un nouveau logiciel'), 'programmation')
})

test('classifyDuty : les faux positifs relevés à la relecture n\'ont plus de type, les vraies tâches gardent le leur', () => {
  const duty = (code, start) => duties[code].find(d => d.startsWith(start))
  for (const [code, start] of [
    ['10010', 'aviser et rapporter'],  // « par rapport à » n'est pas un rapport
    ['11101', 'examiner et analyser'], ['21223', 'étudier et documenter'], ['21234', 'étudier et évaluer'],
    ['41201', 'noter les examens'],  // des tâches de jugement
  ]) assert.equal(classifyDuty(duty(code, start)), null, `${code} ${start}`)
  assert.equal(classifyDuty('planifient les activités du service'), null)
  // « appareils d'enregistrement », « déclencheurs enregistrés » : des objets, pas une saisie
  assert.notEqual(classifyDuty(duty('92101', 'faire la lecture des débitmètres')), 'saisie')
  assert.notEqual(classifyDuty(duty('21223', 'rédiger des scripts')), 'saisie')
  // (« … et rédiger des rapports » : Documents, qui passe avant Classement)
  assert.equal(classifyDuty(duty('14102', 'tenir et mettre à jour les systèmes de classement')), 'documents')
  // Examiner pour vérifier reste une vérification ; enregistrer des données reste une saisie
  assert.equal(classifyDuty(duty('14403', 'examiner les demandes')), 'verification')
  assert.equal(classifyDuty('enregistrer les données dans le système'), 'saisie')
})

test('classifyDuty : l\'audit (« de vérification ») et la conception (« modèles de données ») ne sont pas répétitifs', () => {
  const duty = (code, start) => duties[code].find(d => d.startsWith(start))
  // Repérés en rédigeant les propositions de la page Tâches (refonte « Tâches »)
  assert.equal(classifyDuty(duty('11100', 'effectuer des missions de vérification')), null)
  assert.equal(classifyDuty(duty('11100', 'rédiger un rapport de vérification')), 'documents')
  assert.equal(classifyDuty(duty('22212', 'Concevoir des modèles de données du bâtiment')), null)
  // Les vraies vérifications et les vrais échanges de données gardent leur type
  assert.equal(classifyDuty(duty('92101', 'effectuer des vérifications de sécurité')), 'verification')
  assert.equal(classifyDuty(duty('14100', 'trier, vérifier et traiter')), 'verification')
  assert.equal(classifyDuty(duty('14111', 'échanger des données d\'un logiciel')), 'donnees')
  assert.equal(classifyDuty(duty('21234', 'développer, écrire, modifier')), 'programmation')
})

test('classifyDuty : la 1re règle qui correspond l\'emporte (saisie avant facturation)', () => {
  assert.equal(classifyDuty('recevoir et enregistrer des factures pour la saisie de données'), 'saisie')
  assert.equal(classifyDuty('préparer et émettre des factures'), 'facturation')
})

test('formatDuty : le texte d\'OaSIS est mis en forme (majuscule, sans point final), pas réécrit', () => {
  assert.equal(formatDuty(duties['14111'][3]), 'Vérifier si les données sont exactes et complètes')
  assert.equal(formatDuty('  préparer les   rapports.'), 'Préparer les rapports')
})

test('chaque métier de la vitrine a ses tâches OaSIS', () => {
  for (const o of edition.showcase.occupations) assert.ok(duties[o.noc21_code]?.length > 0, `${o.noc21_code} sans tâches`)
})

test('TASK_RULES : chaque type est unique et a un libellé, des exemples et des mots-clés', () => {
  assert.equal(new Set(TASK_RULES.map(r => r.type)).size, TASK_RULES.length)
  for (const r of TASK_RULES) assert.ok(r.label && r.examples && r.keywords.length, r.type)
})

test('EXCLUDED_OPPORTUNITIES : chaque métier écarté a sa note de lecture', () => {
  assert.ok('11201' in EXCLUDED_OPPORTUNITIES)
  for (const code of Object.keys(EXCLUDED_OPPORTUNITIES)) assert.ok(OCCUPATION_NOTES[code], code)
})
