// Tests de ce que la fiche métier affiche : le niveau et la phrase du signal (d'après le score
// Demande et l'évolution de la part sur un an), et la fiche IA prête à afficher
// (occupation-profiles.json, le fichier commité).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  STRONG_DEMAND, WEAK_DEMAND, occupationProfile, occupationSignal, signalLevel, signalSentence,
} from './occupation-profile.ts'

const { profiles } = JSON.parse(readFileSync(new URL('./occupation-profiles.json', import.meta.url), 'utf-8'))
const NBSP = ' '

test('signalLevel : fort à partir de 67, faible jusqu\'à 33, moyen entre les deux', () => {
  assert.equal(STRONG_DEMAND, 67)
  assert.equal(WEAK_DEMAND, 33)
  assert.equal(signalLevel(67), 'fort')
  assert.equal(signalLevel(100), 'fort')
  assert.equal(signalLevel(66.4), 'moyen')
  assert.equal(signalLevel(33.6), 'moyen')
  assert.equal(signalLevel(33), 'faible')
  assert.equal(signalLevel(0), 'faible')
  assert.equal(signalLevel(null), null)
})

test("signalLevel : le niveau suit le score arrondi de la carte (66,78 s'affiche 67 : fort)", () => {
  assert.equal(signalLevel(66.78), 'fort')
  assert.equal(signalLevel(66.5), 'fort')
  assert.equal(signalLevel(33.22), 'faible')
  assert.equal(signalLevel(33.49), 'faible')
})

test('signalSentence : le niveau de la demande, puis le sens de la part sur un an, sans chiffre', () => {
  assert.equal(signalSentence('fort', -12),
    `Demande forte${NBSP}: ce métier a plus d'offres sur 12 mois que les 2 tiers des métiers notés. ` +
    'Sa part des offres recule sur un an.')
  assert.equal(signalSentence('moyen', 8),
    `Demande moyenne${NBSP}: ce métier est dans le tiers du milieu des métiers notés, selon ses offres sur 12 mois. ` +
    'Sa part des offres monte sur un an.')
  // Entre −5 % et +5 %, la part est stable (trendDirection, comme sur la page Tâches)
  assert.match(signalSentence('faible', 4.9), /moins d'offres sur 12 mois que les 2 tiers.*est stable sur un an\.$/)
  // Sans évolution calculée, seule la 1re phrase
  assert.equal(signalSentence('faible', null),
    `Demande faible${NBSP}: ce métier a moins d'offres sur 12 mois que les 2 tiers des métiers notés.`)
  assert.doesNotMatch(signalSentence('fort', -12), /\d+ ?%/)
})

test('occupationSignal : le niveau et la phrase, ou null sans score Demande', () => {
  assert.deepEqual(occupationSignal(80, -12), { level: 'fort', sentence: signalSentence('fort', -12) })
  assert.equal(occupationSignal(null, 3), null)
})

test('occupationProfile : les tâches et les interventions, chacune avec le nom de sa tâche', () => {
  const p = occupationProfile('14101', profiles)
  assert.deepEqual(p.tasks.map(t => [t.name, t.automatable]), [
    ['Accueil des visiteurs', false], ['Prise de rendez-vous', true], ['Réservations et paiements', true],
    ['Renseignements des patients', false], ['Appels et standard', true],
  ])
  assert.deepEqual(p.interventions[0], {
    title: 'Agenda en ligne', approach: 'outil', taskName: 'Prise de rendez-vous',
    how: profiles['14101'].interventions[0].how, human: profiles['14101'].interventions[0].human,
  })
  // Ni les sources ni l'empreinte ne sont affichées
  assert.deepEqual(Object.keys(p.tasks[0]).sort(), ['automatable', 'description', 'name'])
})

test('occupationProfile : null hors de la vitrine ; aucune intervention si aucune tâche automatisable', () => {
  assert.equal(occupationProfile('99999', profiles), null)
  const hr = occupationProfile('11200', profiles)
  assert.ok(hr.tasks.length > 0)
  assert.deepEqual(hr.interventions, [])
})

test('occupation-profiles.json : chaque intervention trouve le nom de sa tâche', () => {
  for (const code of Object.keys(profiles)) {
    for (const i of occupationProfile(code, profiles).interventions) assert.ok(i.taskName, `${code} : ${i.title}`)
  }
})
