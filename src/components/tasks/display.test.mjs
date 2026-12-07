// Tests des fonctions d'affichage de la page Tâches (npm test, sans bibliothèque).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashTarget } from './display.ts'

test("hashTarget : l'identifiant visé par l'adresse, décodé ; null sans ancre ou si elle est mal formée", () => {
  assert.equal(hashTarget('#saisie'), 'saisie')
  assert.equal(hashTarget('#donn%C3%A9es'), 'données')
  assert.equal(hashTarget(''), null)
  assert.equal(hashTarget('#'), null)
  assert.equal(hashTarget('#saisie%'), null)          // un « % » seul : decodeURIComponent lèverait une erreur
  assert.equal(hashTarget('#%E0%A4%A'), null)
})
