// Tests de la règle tâche → type, des tâches retenues et des phrases de la carte Opportunité.
// Les tâches sont les vraies (oasis-duties.json, écrit par pipeline/duties.py).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  MAX_PER_TYPE, MAX_TASKS, TASK_RULES, buildOpportunity, classifyDuty, describeWhere, explainSignal, isHeading,
  pickTasks,
} from './opportunity.ts'
import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const edition = read('./report-edition.json')
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables → espaces simples

const SIGNAL = {
  demand_score: 82, dynamic_score: 81, tension_score: 60, automation_score: 88,
  dynamic_change_pct: 18.2, wage_change_pct: 4.4,
}
const WHERE = {
  familyLabel: 'Soutien administratif et logistique', nDirect: 232, n12m: 2000,
  sectors: [{ label: 'Professional services', share: 0.5474 }, { label: 'Information', share: 0.1 },
    { label: 'Finance', share: 0.05 }],
}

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

test("pickTasks : chaque type du métier au moins une fois, puis jusqu'à 5 tâches, au plus 2 du même type, dans l'ordre d'OaSIS", () => {
  const typesOf = code => [...new Set(duties[code].map(classifyDuty).filter(Boolean))]
  const countsOf = tasks => tasks.reduce((c, t) => ({ ...c, [t.type]: (c[t.type] ?? 0) + 1 }), {})
  // General office support workers : 12 tâches répétitives de 7 types, plus que MAX_TASKS
  const many = pickTasks(duties['14100'])
  assert.deepEqual(many.map(t => t.type).filter((t, i, all) => all.indexOf(t) === i).sort(), typesOf('14100').sort())
  assert.equal(many.length, 7)
  assert.ok(Object.values(countsOf(many)).every(n => n === 1))
  const positions = many.map(t => duties['14100'].findIndex(d => d.slice(1, 25) === t.text.slice(1, 25)))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
  // Accounting and related clerks : 6 types, 7 tâches répétitives : une par type, rien à compléter
  assert.equal(pickTasks(duties['14200']).length, 6)
  // Data entry clerks : 3 types, 4 tâches répétitives : on complète, au plus 2 du même type
  const few = pickTasks(duties['14111'])
  assert.deepEqual(few.map(t => t.type), ['saisie', 'saisie', 'donnees', 'verification'])
  assert.ok(few.length <= MAX_TASKS && Object.values(countsOf(few)).every(n => n <= MAX_PER_TYPE))
})

test('pickTasks : le texte d\'OaSIS est mis en forme (majuscule, sans point final), pas réécrit', () => {
  const tasks = pickTasks(duties['14111'])
  assert.equal(tasks[3].text, 'Vérifier si les données sont exactes et complètes')
  assert.equal(tasks[3].label, TASK_RULES.find(r => r.type === 'verification').label)
})

test('explainSignal : une phrase, sans chiffre, qui suit le sens des mesures', () => {
  const up = plain(explainSignal(SIGNAL))
  assert.match(up, /^Ce métier est plus demandé que la plupart des métiers, /)
  assert.match(up, /sa part dans les offres progresse sur un an plus que pour la plupart des métiers/)
  assert.match(up, /les salaires proposés montent, et ses tâches comptent parmi les plus faciles à automatiser\.$/)
  assert.doesNotMatch(up, /\d/)
  const down = plain(explainSignal({ ...SIGNAL, dynamic_score: 10, dynamic_change_pct: -30, wage_change_pct: -2 }))
  assert.match(down, /sa part dans les offres recule sur un an plus que pour la plupart des métiers/)
  assert.match(down, /les salaires proposés baissent/)
})

test('explainSignal : une mesure absente ne donne pas de morceau de phrase', () => {
  const s = explainSignal({ ...SIGNAL, wage_change_pct: null, tension_score: null })
  assert.doesNotMatch(s, /salaire/)
  assert.match(s, /\.$/)
})

test('describeWhere : les 3 premiers secteurs et la part des offres dont le secteur est connu', () => {
  const where = describeWhere(WHERE)
  assert.equal(where.family, 'Soutien administratif et logistique')
  assert.equal(plain(where.sectors),
    'Professional services (55 %), Information (10 %), Finance (5 %), d\'après les offres directes, ' +
    'soit 12 % des offres de ce métier : les sites partenaires ne donnent pas le secteur.')
})

test('describeWhere : sous 30 offres directes, le secteur est inconnu', () => {
  const where = describeWhere({ ...WHERE, nDirect: 1, sectors: [{ label: 'Public administration', share: 1 }] })
  assert.match(plain(where.sectors), /^Secteur inconnu : 1 offre directe sur 12 mois/)
  assert.doesNotMatch(where.sectors, /Public administration/)
})

test('buildOpportunity : moins de 3 tâches répétitives, la fiche le dit ; aucune, elle le dit aussi', () => {
  const few = buildOpportunity({ ...SIGNAL, ...WHERE, duties: duties['12100'] })  // Executive assistants
  assert.ok(few.tasks.length > 0 && few.tasks.length < 3)
  assert.match(few.tasksNote, /tâches de jugement/)
  assert.doesNotMatch(few.tasksNote, / :/)  // espace insécable avant les deux-points
  const none = buildOpportunity({ ...SIGNAL, ...WHERE, duties: duties['11102'] })
  assert.deepEqual(none.tasks, [])
  assert.match(none.tasksNote, /aucune tâche répétitive/)
})

test('buildOpportunity : un métier absent du fichier des tâches garde son « pourquoi » et son « où »', () => {
  const o = buildOpportunity({ ...SIGNAL, ...WHERE, duties: null })
  assert.deepEqual(o.tasks, [])
  assert.match(o.tasksNote, /pas encore/)
  assert.ok(o.why.length > 0 && o.sectors.length > 0)
})

test('chaque métier de la vitrine a ses tâches, et aucune fiche ne donne de consigne ni de cause', () => {
  const forbidden = /recommand|il faut|devrait|à cause|parce que|grâce à/i
  for (const o of edition.showcase.occupations) {
    assert.ok(duties[o.noc21_code]?.length > 0, `${o.noc21_code} sans tâches`)
    const opp = buildOpportunity({
      ...o, familyLabel: 'Famille', nDirect: o.n_direct_postings, n12m: o.n_postings_12m,
      dynamic_change_pct: o.change_pct, duties: duties[o.noc21_code],
      sectors: o.top_sectors.map(s => ({ label: s.sector, share: s.share })),
    })
    // Le texte écrit par l'app ; les tâches sont le texte officiel d'OaSIS, cité tel quel
    const text = [opp.why, opp.sectors, opp.tasksNote ?? ''].join(' ')
    assert.doesNotMatch(text, forbidden, o.noc21_code)
  }
})

test('TASK_RULES : chaque type est unique et a un libellé, des exemples et des mots-clés', () => {
  assert.equal(new Set(TASK_RULES.map(r => r.type)).size, TASK_RULES.length)
  for (const r of TASK_RULES) assert.ok(r.label && r.examples && r.keywords.length, r.type)
})

test('EXCLUDED_OPPORTUNITIES : chaque métier écarté a sa note de lecture', () => {
  assert.ok('11201' in EXCLUDED_OPPORTUNITIES)
  for (const code of Object.keys(EXCLUDED_OPPORTUNITIES)) assert.ok(OCCUPATION_NOTES[code], code)
})
