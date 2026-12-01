// Tests de parentPath (npm test).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parentPath } from './parent-path.ts'

test('parentPath : une fiche remonte à sa liste, une page au tableau de bord', () => {
  assert.equal(parentPath('/occupations/21232'), '/occupations')
  assert.equal(parentPath('/families'), '/')
  assert.equal(parentPath('/methodology/'), '/')
  assert.equal(parentPath('/reports/full/abc'), '/reports')
  assert.equal(parentPath('/'), null)
})
