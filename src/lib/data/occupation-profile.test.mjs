// Tests de ce que la fiche métier affiche : le niveau et la phrase du signal (d'après le score
// Demande et l'évolution de la part sur un an), et la fiche IA prête à afficher
// (occupation-profiles.json, le fichier commité).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  STRONG_DEMAND, WEAK_DEMAND, occupationProfile, occupationSignal, profileViews, signalLevel,
} from './occupation-profile.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { profiles } = read('./occupation-profiles.json')
const { duties } = read('./oasis-duties.json')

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

test('occupationSignal : un titre, une explication sans chiffre (métiers notés définis) et la tendance', () => {
  assert.deepEqual(occupationSignal(80, -12), {
    level: 'fort', title: 'Demande forte',
    detail: "Plus d'offres sur 12 mois que les 2 tiers des métiers notés (ceux qui en ont au moins 200).",
    trend: 'recul', trendLabel: 'En recul', changePct: -12,
  })
  const middle = occupationSignal(50, 8)
  assert.equal(middle.title, 'Demande moyenne')
  assert.equal(middle.detail, 'Ses offres sur 12 mois le placent dans le tiers du milieu des métiers notés (ceux qui en ont au moins 200).')
  assert.equal(middle.trendLabel, 'En hausse')
  // Entre −5 % et +5 %, la part est stable (trendDirection, comme sur la page Tâches)
  const weak = occupationSignal(10, 4.9)
  assert.equal(weak.title, 'Demande faible')
  assert.match(weak.detail, /^Moins d'offres sur 12 mois que les 2 tiers des métiers notés/)
  assert.equal(weak.trendLabel, 'Stable')
  // Sans évolution calculée, pas de tendance ; sans score Demande, pas de signal
  assert.deepEqual([occupationSignal(10, null).trend, occupationSignal(10, null).trendLabel], [null, null])
  assert.equal(occupationSignal(null, 3), null)
})

// Une fiche d'exemple : 14101 (types de la règle : 2 planification, 3 facturation, 5 saisie,
// 6 et 7 demandes, 8 saisie), dans le désordre des types, pour voir le tri
const SAMPLE = {
  tasks: [
    { name: 'Gestion des appels', description: 'Répond aux appels.', sources: [6, 7, 8] },
    { name: 'Encaissement des paiements', description: 'Encaisse les paiements.', sources: [5, 3] },
    { name: 'Prise des rendez-vous', description: 'Fixe les rendez-vous.', sources: [1, 2] },
  ],
  interventions: [
    { title: 'Agenda en ligne', task: 3, approach: 'outil', how: 'Comment.', human: 'Humain.' },
  ],
}

test("occupationProfile : le type de chaque tâche vient de sa 1re source typée, et l'ordre suit les types", () => {
  const p = occupationProfile('14101', { '14101': SAMPLE }, duties)
  // saisie (n° 5, avant la n° 3 facturation), planification (n° 2, la n° 1 n'a pas de type), demandes
  assert.deepEqual(p.tasks.map(t => [t.name, t.type, t.typeLabel]), [
    ['Encaissement des paiements', 'saisie', 'Saisie et enregistrement'],
    ['Prise des rendez-vous', 'planification', 'Rendez-vous et horaires'],
    ['Gestion des appels', 'demandes', 'Demandes et courrier'],
  ])
  // L'intervention garde le nom et le type de sa tâche, quel que soit l'ordre d'affichage
  assert.deepEqual(p.interventions[0], { title: 'Agenda en ligne', approach: 'outil',
    taskName: 'Prise des rendez-vous', taskType: 'planification', how: 'Comment.', human: 'Humain.' })
  // Ni les sources ni l'empreinte ne sont affichées
  assert.deepEqual(Object.keys(p.tasks[0]).sort(), ['description', 'name', 'type', 'typeLabel'])
})

test('occupationProfile : null hors de la vitrine ; ni tâche ni intervention sans tâche automatisable', () => {
  assert.equal(occupationProfile('99999', profiles, duties), null)
  const hr = occupationProfile('11200', profiles, duties)
  assert.deepEqual([hr.tasks, hr.interventions], [[], []])
})

test('occupation-profiles.json : chaque intervention trouve le nom de sa tâche', () => {
  for (const code of Object.keys(profiles)) {
    for (const i of occupationProfile(code, profiles, duties).interventions) assert.ok(i.taskName, `${code} : ${i.title}`)
  }
})

test("occupationProfile : chaque intervention porte le type de la tâche qu'elle vise", () => {
  const v = occupationProfile('11100', profiles, duties)
  assert.ok(v.interventions.length > 0)
  for (const i of v.interventions) {
    assert.equal(i.taskType, v.tasks.find(t => t.name === i.taskName).type)
  }
})

test('profileViews : une vue par métier qui a une fiche', () => {
  const all = profileViews(profiles, duties)
  assert.deepEqual(Object.keys(all).sort(), Object.keys(profiles).sort())
  assert.deepEqual(all['11100'], occupationProfile('11100', profiles, duties))
})
