// Tests du gabarit des phrases des familles (npm test, sans bibliothèque).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeFamily, fractionWord, overviewHeadline, withoutArticle } from './families-text.ts'

const plain = text => text.replace(/\s/g, ' ')  // espaces insécables de fr-CA → espaces simples
const facts = (overrides = {}) => ({
  family_code: '14', n_occupations: 10, n_postings_12m: 15743, demand_share: 0.03586,
  dynamic_change_pct: -21.7, n_falling: 9, risers: [], showcase_share: 0.257,
  activities: ["la consignation d'information", "le traitement de l'information", 'la planification'],
  ...overrides,
})

test('describeFamily : le texte validé pour le soutien administratif', () => {
  assert.deepEqual(describeFamily(facts()).map(plain), [
    '10 métiers, 15 743 offres en 12 mois : le quart de la vitrine (3,6 % des offres du Canada).',
    'En un an, la famille pèse 22 % de moins dans les offres. 9 métiers sur 10 reculent, aucun ne progresse.',
    "Tâches typiques selon OaSIS : consignation d'information, traitement de l'information, planification.",
  ])
})

test('describeFamily : sous 20 % de la vitrine, seulement la part du Canada', () => {
  assert.equal(plain(describeFamily(facts({ showcase_share: 0.08, demand_share: 0.0117, n_occupations: 6, n_postings_12m: 5127 }))[0]),
    '6 métiers, 5 127 offres en 12 mois (1,2 % des offres du Canada).')
})

test('describeFamily : 1, 2 ou 3 métiers en hausse', () => {
  const one = describeFamily(facts({ n_falling: 5, n_occupations: 6, risers: [{ name: 'Software developers', change_pct: 18.2 }] }))[1]
  assert.match(plain(one), /5 métiers sur 6 reculent ; seul Software developers progresse \(\+18 %\)\.$/)
  const two = describeFamily(facts({ risers: [{ name: 'A', change_pct: 19 }, { name: 'B', change_pct: 9 }] }))[1]
  assert.match(plain(two), /; 2 progressent : A \(\+19 %\) et B \(\+9 %\)\.$/)
  const three = describeFamily(facts({ risers: [1, 2, 3].map(i => ({ name: `M${i}`, change_pct: i })) }))[1]
  assert.match(three, /; 3 progressent\.$/)
})

test('describeFamily : sans Dynamique, stable, en hausse, au singulier', () => {
  assert.equal(describeFamily(facts({ dynamic_change_pct: null }))[1], "Trop peu d'offres récentes pour mesurer l'évolution de sa part.")
  assert.match(describeFamily(facts({ dynamic_change_pct: 0.3 }))[1], /^En un an, la famille pèse autant dans les offres\./)
  assert.match(plain(describeFamily(facts({ dynamic_change_pct: 12.4 }))[1]), /pèse 12 % de plus/)
  assert.match(describeFamily(facts({ n_falling: 1, n_occupations: 3 }))[1], /1 métier sur 3 recule,/)
})

test("describeFamily : « autres » n'a pas de tâches communes", () => {
  assert.equal(describeFamily(facts({ family_code: 'autres', activities: [null, null, null] }))[2],
    'Métiers de catégories différentes de la CNP : pas de tâches communes à décrire.')
})

test('fractionWord et withoutArticle', () => {
  assert.equal(fractionWord(0.257), 'le quart')
  assert.equal(fractionWord(0.29), 'environ le quart')
  assert.equal(fractionWord(0.34), 'le tiers')
  assert.equal(fractionWord(0.19), null)
  assert.equal(withoutArticle("l'analyse de données"), 'analyse de données')
  assert.equal(withoutArticle('les échanges entre collègues'), 'échanges entre collègues')
})

test('overviewHeadline : une période par phrase', () => {
  const sentences = overviewHeadline(
    [{ family_label: 'Autres métiers', dynamic_change_pct: -31.8 }, { family_label: 'Droit', dynamic_change_pct: -13.8 },
     { family_label: 'Sans mesure', dynamic_change_pct: null }],
    { automatableChangePct: -11.68, controlChangePct: 7.16, firstYear: 2023, lastYear: 2026 },
  ).map(plain)
  assert.deepEqual(sentences, [
    'En un an, les 2 familles de tâches pèsent moins dans les offres, de −14 % (droit) à −32 % (autres métiers).',
    'De 2023 à 2026, la part des métiers automatisables évolue de −11,7 %, celle des métiers peu automatisables de mêmes niveaux de formation de +7,2 %.',
  ])
})
