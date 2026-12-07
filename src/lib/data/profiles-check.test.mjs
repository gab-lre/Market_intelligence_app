// Tests des fiches métier rédigées par IA (tâches principales et interventions) : les règles de
// chaque fiche, l'empreinte des tâches OaSIS, ce qui reste à rédiger et le fichier commité
// (occupation-profiles.json). Sur les vraies tâches OaSIS (oasis-duties.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { classifyDuty } from './opportunity.ts'
import { tasksHash } from './publication.ts'
import {
  PROFILE_PROMPT_VERSION, checkProfile, checkProfiles, profilesToDo, stampProfiles,
} from './profiles-check.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const committed = read('./occupation-profiles.json')

// 14101 (Receptionists) : 8 tâches OaSIS. Types de la règle : 1 —, 2 planification, 3 facturation,
// 4 —, 5 saisie (une tâche mélangée : accueil, rendez-vous, paiements), 6 et 7 demandes, 8 saisie.
// La fiche ne garde que les tâches automatisables : l'accueil (n° 1) et les patients (n° 4) n'y sont pas.
const RECEPTIONISTS = {
  tasks: [
    { name: 'Prise des rendez-vous', sources: [2, 5],
      description: 'Fixe les rendez-vous des clients et des patients dans un agenda papier ou informatisé.' },
    { name: 'Encaissement des paiements', sources: [3, 5],
      description: 'Enregistre les réservations, vérifie les cartes de crédit, encaisse les paiements et remet les reçus.' },
    { name: 'Gestion des appels', sources: [6, 7, 8],
      description: 'Répond aux appels, les filtre et les transfère au bon service, et prend les messages.' },
  ],
  interventions: [
    { title: 'Agenda en ligne', task: 1, approach: 'outil',
      how: 'Les clients prennent et déplacent eux-mêmes leurs rendez-vous en ligne, avec des rappels automatiques.',
      human: 'Les urgences et les cas particuliers.' },
    { title: 'Menu vocal', task: 3, approach: 'outil',
      how: 'Le système téléphonique propose un menu vocal qui transfère chaque appel au bon service et prend les messages.',
      human: 'Les appels sensibles ou complexes.' },
    { title: 'Paiement en ligne', task: 2, approach: 'outil',
      how: 'Le client paie au moment de réserver et reçoit son reçu par courriel, sans saisie au comptoir.',
      human: 'Les remboursements et les litiges.' },
  ],
}
const EMPTY = { meta: committed.meta, profiles: {} }
const stamped = (additions, file = EMPTY) => stampProfiles(duties, file, additions, '2026-12-06')
const errorsOf = change => {
  const profile = structuredClone(RECEPTIONISTS)
  change(profile)
  return checkProfile('14101', duties['14101'], profile).join(' | ')
}

test("checkProfile : la fiche d'exemple de 14101 respecte toutes les règles", () => {
  assert.deepEqual(duties['14101'].map(classifyDuty), [null, 'planification', 'facturation', null, 'saisie',
    'demandes', 'demandes', 'saisie'])
  assert.deepEqual(checkProfile('14101', duties['14101'], RECEPTIONISTS), [])
})

test('checkProfile : les tâches automatisables (nombre, longueurs, phrase, mots interdits)', () => {
  assert.match(errorsOf(p => p.tasks.push(...p.tasks)), /0 à 5 tâches \(6\)/)
  assert.match(errorsOf(p => { p.tasks[0].name = 'x'.repeat(46) }), /name dépasse 45/)
  assert.match(errorsOf(p => { p.tasks[0].name = 'Prise des rendez-vous.' }), /name.*point final/)
  assert.match(errorsOf(p => { p.tasks[0].description = `${'x'.repeat(200)}.` }), /description dépasse 200/)
  assert.match(errorsOf(p => { p.tasks[0].description = 'Fixe les rendez-vous' }), /description.*point final/)
  assert.match(errorsOf(p => { p.tasks[0].description = 'Il faut fixer les rendez-vous.' }), /il faut/)
  assert.match(errorsOf(p => { p.tasks[0].description = 'Fixe les rendez-vous dans Outlook.' }), /marque/)
  assert.match(errorsOf(p => { p.tasks[0].description = 'Fixe les rendez-vous : papier ou logiciel.' }), /deux-points/)
})

test('checkProfile : chaque tâche a une source typée par la règle ; les tâches de jugement ne sont pas reprises', () => {
  assert.match(errorsOf(p => { p.tasks[0].sources = [] }), /tâche 1.*sources/)
  assert.match(errorsOf(p => { p.tasks[0].sources = [9] }), /n° 9/)
  // Les tâches OaSIS n° 1 et 4 n'ont pas de type : une tâche qui ne reprend qu'elles est refusée
  assert.match(errorsOf(p => { p.tasks[0].sources = [1, 4] }), /tâche 1.*aucune source typée/)
  // Une source sans type peut compléter une source typée (n° 1 avec n° 2)
  assert.equal(errorsOf(p => { p.tasks[0].sources = [1, 2] }), '')
  // Un intertitre d'OaSIS (« Les agents aux achats ») ne peut pas être une source
  const withHeading = ['Les agents aux achats', ...duties['14101']]
  const shifted = structuredClone(RECEPTIONISTS)
  for (const t of shifted.tasks) t.sources = t.sources.map(n => n + 1)
  assert.deepEqual(checkProfile('14101', withHeading, shifted), [])
  shifted.tasks[0].sources = [1, 3]
  assert.match(checkProfile('14101', withHeading, shifted).join(' | '), /n° 1 est un intertitre/)
})

test('checkProfile : au plus 3 interventions, sur des tâches différentes ; aucune sans tâche', () => {
  assert.match(errorsOf(p => { p.interventions[0].task = 7 }), /intervention 1.*tâche 7/)
  assert.match(errorsOf(p => { p.interventions[1].task = 1 }), /même tâche/)
  assert.match(errorsOf(p => p.interventions.push({ ...p.interventions[0], task: 3 })), /3 interventions au plus/)
  assert.match(errorsOf(p => { p.interventions[0].approach = 'magie' }), /approach/)
  assert.match(errorsOf(p => { p.interventions[0].title = 'x'.repeat(41) }), /title dépasse 40/)
  assert.match(errorsOf(p => { p.interventions[0].how = 'x'.repeat(161) }), /how dépasse 160/)
  assert.match(errorsOf(p => { p.interventions[0].human = 'x'.repeat(101) }), /human dépasse 100/)
  assert.match(errorsOf(p => { p.interventions[0].how = 'Une solution recommandée par le cabinet.' }), /recommand/)
  // Des tâches, mais aucune intervention ; des interventions sans tâche
  assert.match(errorsOf(p => { p.interventions = [] }), /aucune intervention/)
  assert.match(errorsOf(p => { p.tasks = [] }), /intervention 1.*tâche 1 inconnue/)
  // Un métier sans tâche automatisable : ni tâche ni intervention
  assert.equal(errorsOf(p => { p.tasks = []; p.interventions = [] }), '')
})

test('checkProfile : une fiche mal formée est signalée, sans faire tomber le contrôle', () => {
  // Sans tâche automatisable et sans champ interventions : la page planterait sur p.interventions.map
  assert.match(errorsOf(p => { p.tasks = []; delete p.interventions }), /interventions n'est pas une liste/)
  assert.match(errorsOf(p => { p.tasks = 'aucune' }), /tasks n'est pas une liste/)
  assert.match(errorsOf(p => { p.tasks[1] = null }), /tâche 2 n'est pas un objet/)
  assert.match(errorsOf(p => { p.interventions[0] = null }), /intervention 1 n'est pas un objet/)
})

test("stampProfiles : ajoute l'empreinte des tâches OaSIS, la version de la consigne et la date, codes triés", () => {
  const file = stamped({ '14101': RECEPTIONISTS, '12200': RECEPTIONISTS })
  assert.deepEqual(Object.keys(file.profiles), ['12200', '14101'])
  assert.deepEqual(file.profiles['14101'], { ...RECEPTIONISTS, duties_hash: tasksHash(duties['14101']),
    prompt_version: PROFILE_PROMPT_VERSION, date: '2026-12-06' })
  assert.throws(() => stamped({ '99999': RECEPTIONISTS }), /99999/)
})

test("profilesToDo : les métiers sans fiche, ou dont les tâches OaSIS ont changé, avec leur bloc d'entrée", () => {
  const all = profilesToDo(duties, EMPTY)
  assert.equal(all.length, Object.keys(duties).length)
  const block = all.find(t => t.code === '14101')
  assert.equal(block.reason, 'absente')
  assert.deepEqual(block.duties[1], { n: 2, text: duties['14101'][1], type: 'planification' })
  const one = stamped({ '14101': RECEPTIONISTS })
  assert.equal(profilesToDo(duties, one).length, all.length - 1)
  one.profiles['14101'].duties_hash = '000000000000'
  assert.deepEqual(profilesToDo(duties, one).filter(t => t.code === '14101').map(t => t.reason), ['tâches modifiées'])
  // Une fiche rédigée avec une autre version de la consigne est à refaire
  const older = stamped({ '14101': RECEPTIONISTS })
  older.profiles['14101'].prompt_version = PROFILE_PROMPT_VERSION - 1
  assert.deepEqual(profilesToDo(duties, older).filter(t => t.code === '14101').map(t => t.reason), ['consigne modifiée'])
})

test('checkProfiles : un code inconnu, une empreinte périmée ou une autre version de la consigne', () => {
  const file = stamped({ '14101': RECEPTIONISTS })
  assert.deepEqual(checkProfiles(duties, file), [])
  const bad = structuredClone(file)
  bad.profiles['99999'] = bad.profiles['14101']
  bad.profiles['14101'].duties_hash = '000000000000'
  const errors = checkProfiles(duties, bad).join(' | ')
  assert.match(errors, /99999.*inconnu/)
  assert.match(errors, /14101.*tâches OaSIS modifiées/)
  bad.profiles['14101'].prompt_version = 0
  assert.match(checkProfiles(duties, bad).join(' | '), /consigne version 0/)
})

test('occupation-profiles.json : chaque métier de la vitrine a sa fiche, et toutes passent les contrôles', () => {
  assert.deepEqual(checkProfiles(duties, committed), [])
  assert.deepEqual(profilesToDo(duties, committed).map(t => t.code), [])
  assert.equal(Object.keys(committed.profiles).length, Object.keys(duties).length)
})

test('la consigne versionnée porte la version des fiches', () => {
  const consigne = readFileSync(new URL('../../../docs/ia/consigne-fiches.md', import.meta.url), 'utf-8')
  assert.match(consigne, new RegExp(`Version ${PROFILE_PROMPT_VERSION}\\b`))
})
