// Tests des outils du script des fiches : l'empreinte des tâches, les défauts d'un texte rédigé par IA
// et la lecture de la dernière publication (data/publish).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkText, parseCsv, publicationTaskOccupations, tasksHash } from './publication.ts'

test('tasksHash : 12 caractères, la même empreinte pour les mêmes tâches, une autre si une tâche change', () => {
  const tasks = ['saisir les données', 'vérifier les factures']
  assert.match(tasksHash(tasks), /^[0-9a-f]{12}$/)
  assert.equal(tasksHash(tasks), tasksHash([...tasks]))
  assert.notEqual(tasksHash(tasks), tasksHash(['saisir les données', 'vérifier des factures']))
})

test('parseCsv : les en-têtes, les champs entre guillemets (virgules, guillemets doublés) et les champs vides', () => {
  const text = 'code,name,ratio\n41,"Droit, enseignement",0.86\n42,"Le ""bureau""",\n'
  assert.deepEqual(parseCsv(text), [
    { code: '41', name: 'Droit, enseignement', ratio: '0.86' },
    { code: '42', name: 'Le "bureau"', ratio: '' },
  ])
})

test("publicationTaskOccupations : la vitrine de la publication (version unique), comme la lit l'app", () => {
  const scores = [
    { noc21_code: '14111', version: 'unique', is_showcase: 'true', n_postings_12m: '1383', n_postings_prev_3m: '400',
      dynamic_ratio: '0.75', overall_score: '61.2' },
    { noc21_code: '14111', version: 'all', is_showcase: 'true', n_postings_12m: '9999', n_postings_prev_3m: '1',
      dynamic_ratio: '2', overall_score: '1' },
    { noc21_code: '14110', version: 'unique', is_showcase: 'true', n_postings_12m: '120', n_postings_prev_3m: '',
      dynamic_ratio: '', overall_score: '' },
    { noc21_code: '99999', version: 'unique', is_showcase: 'false', n_postings_12m: '5', n_postings_prev_3m: '1',
      dynamic_ratio: '1', overall_score: '50' },
  ]
  const occupations = [{ noc21_code: '14111', noc21_name: 'Data entry clerks' },
    { noc21_code: '14110', noc21_name: 'General office clerks' }]
  const families = [{ noc21_code: '14111', family_code: '141' }]
  const taskFamilies = [{ family_code: '141', family_label: 'Soutien administratif et logistique' }]
  const result = publicationTaskOccupations({ scores, occupations, families, taskFamilies })
  assert.equal(result.length, 2)
  const [entry, unranked] = result
  assert.deepEqual({ ...entry, changePct: undefined }, { code: '14111', name: 'Data entry clerks',
    family: 'Soutien administratif et logistique', n12m: 1383, nPrev3m: 400, changePct: undefined, ranked: true,
    nDirect: 0, sectors: [] })
  assert.ok(Math.abs(entry.changePct - -25) < 1e-9)  // (0,75 − 1) × 100, comme transform.ts
  assert.deepEqual(unranked, { code: '14110', name: 'General office clerks', family: null, n12m: 120,
    nPrev3m: null, changePct: null, ranked: false, nDirect: 0, sectors: [] })
})

test("checkText : vide, trop long, consigne ou cause, marque et deux-points sont signalés", () => {
  assert.deepEqual(checkText('k', 'how', 'Le logiciel comptable prépare les états.', 200), [])
  assert.deepEqual(checkText('k', 'how', '  ', 200), ['k : how est vide'])
  assert.match(checkText('k', 'how', 'x'.repeat(201), 200).join(), /dépasse 200 caractères/)
  assert.match(checkText('k', 'how', 'Il faut tout saisir.', 200).join(), /contient « il faut »/)
  assert.match(checkText('k', 'how', 'Saisie dans QuickBooks.', 200).join(), /cite une marque/)
  assert.match(checkText('k', 'how', 'Saisie : facile.', 200).join(), /deux-points/)
})
