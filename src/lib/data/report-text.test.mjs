// Tests du rapport « insights » (npm test, sans bibliothèque) : les affirmations du texte
// sont vérifiées contre le fichier d'édition commité (pipeline/report.py).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { checkClaims } from './report-text.ts'

const edition = JSON.parse(readFileSync(new URL('./report-edition.json', import.meta.url), 'utf-8'))
const copy = () => structuredClone(edition)
const flow = (e, name) => e.trend.flows.find(f => f.flow === name)
const dose = (e, sample) => e.dose.find(d => d.sample === sample)

test("checkClaims : toutes les affirmations sont vraies dans l'édition commitée", () => {
  assert.deepEqual(checkClaims(edition), [])
})

test('checkClaims : le témoin qui baisse fait tomber gap_opposite', () => {
  const e = copy(); e.trend.control_change_pct = -1
  assert.deepEqual(checkClaims(e), ['gap_opposite'])
})

test('checkClaims : 2 hausses sur 10 mois font tomber declines_most_months', () => {
  const e = copy(); e.trend.declining_months = e.trend.compared_months - 2
  assert.deepEqual(checkClaims(e), ['declines_most_months'])
})

test('checkClaims : les offres directes en hausse font tomber lower_in_both_flows', () => {
  const e = copy(); flow(e, 'directes').end_share = flow(e, 'directes').start_share + 0.01
  assert.deepEqual(checkClaims(e), ['lower_in_both_flows'])
})

test('checkClaims : une famille en hausse fait tomber most_falling', () => {
  const e = copy(); e.families[0].change_pct = 3
  assert.deepEqual(checkClaims(e), ['most_falling'])
})

test('checkClaims : moins de 3 métiers sur 4 en baisse font tomber most_falling', () => {
  const e = copy(); e.showcase.n_falling = Math.floor(0.75 * e.showcase.n_ranked) - 1
  assert.deepEqual(checkClaims(e), ['most_falling'])
})

test('checkClaims : aucun métier, ou plus du quart, en hausse font tomber few_rising', () => {
  const none = copy(); none.showcase.n_rising = 0
  assert.deepEqual(checkClaims(none), ['few_rising'])
  const many = copy(); many.showcase.n_rising = Math.floor(many.showcase.n_ranked / 4) + 1
  assert.deepEqual(checkClaims(many), ['few_rising'])
})

test('checkClaims : un effet significatif hors catégorie 1 fait tomber dose_modest', () => {
  const e = copy(); dose(e, 'without_category_1').t_stat = -2.5
  assert.deepEqual(checkClaims(e), ['dose_modest'])
  const weak = copy(); dose(weak, 'all').t_stat = -1.5
  assert.deepEqual(checkClaims(weak), ['dose_modest'])
})
