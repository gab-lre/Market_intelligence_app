// Tests des formats d'affichage des métiers (npm test, sans bibliothèque).
// toLocaleString('fr-CA') sépare les milliers par une espace insécable : on la remplace par une espace simple.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { capitalize, formatChange, formatMillions, formatShare } from './display.ts'

const plain = text => text.replace(/\s/g, ' ')

test('formatShare : part en %, virgule décimale, « < 1 % » pour une part non nulle trop petite', () => {
  assert.equal(plain(formatShare(0.0046, 2)), '0,46 %')
  assert.equal(plain(formatShare(0.504, 0)), '50 %')
  assert.equal(plain(formatShare(1 / 505, 0)), '< 1 %')
  assert.equal(plain(formatShare(0, 0)), '0 %')
  assert.equal(formatShare(null), '—')
})

test('formatChange : signe explicite, arrondi à l\'entier', () => {
  assert.equal(plain(formatChange(18.2)), '+18 %')
  assert.equal(plain(formatChange(-3.6)), '−4 %')
  assert.equal(plain(formatChange(0.2)), '0 %')
  assert.equal(plain(formatChange(-1.5838, 1)), '−1,6 %')
  assert.equal(formatChange(null), '—')
})

test('capitalize : première lettre en majuscule, le reste intact', () => {
  assert.equal(capitalize('census enumerator'), 'Census enumerator')
  assert.equal(capitalize('Developer, software'), 'Developer, software')
})

test('formatMillions : millions avec virgule, 2 décimales au plus', () => {
  assert.equal(plain(formatMillions(2538709)), '2,54 M')
  assert.equal(plain(formatMillions(3000000)), '3 M')
  assert.equal(formatMillions(null), '—')
})
