// Tests des fonctions pures de transform.ts, sans réseau ni bibliothèque.
// Lancer : npm test (node --test, intégré à Node 24, qui lit le TypeScript directement).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildRestUrl, chunk, isValidNocCode, latestLoadPerMonth, toBreakdown, toGroupComparison,
  familyChips, filterByFamily, filterOccupations, occupationsUrl, sortOccupations, summarizeRobustness, toIndexSeries, toOccupationSummary, toTaskFamilies,
} from './transform.ts'

test('buildRestUrl : adresse PostgREST avec select et filtres encodés', () => {
  const url = buildRestUrl('https://abc.supabase.co/', 'mi_occupations', 'noc21_code,noc21_name', {
    teer: 'eq.1', order: 'noc21_code',
  })
  const parsed = new URL(url)
  assert.equal(parsed.origin + parsed.pathname, 'https://abc.supabase.co/rest/v1/mi_occupations')
  assert.equal(parsed.searchParams.get('select'), 'noc21_code,noc21_name')
  assert.equal(parsed.searchParams.get('teer'), 'eq.1')
  assert.equal(parsed.searchParams.get('order'), 'noc21_code')
})

test("buildRestUrl : une URL qui contient déjà /rest/v1/ n'est pas doublée", () => {
  const url = buildRestUrl('https://abc.supabase.co/rest/v1/', 'mi_publication', 'first_month')
  assert.equal(url, 'https://abc.supabase.co/rest/v1/mi_publication?select=first_month')
})

test('isValidNocCode : seulement 2 à 5 chiffres', () => {
  assert.ok(isValidNocCode('14100'))
  assert.ok(isValidNocCode('11'))
  for (const bad of ['', '1', '123456', '14100&version=eq.all', 'abc', '14 100']) {
    assert.equal(isValidNocCode(bad), false, bad)
  }
})

const info = { noc21_code: '14100', noc21_name: 'General office support workers', teer: 4 }
const scores = { version: 'unique', dynamic_ratio: 1.25, overall_score: 60 }

test('toOccupationSummary : aplatit le métier et calcule la Dynamique en %', () => {
  const summary = toOccupationSummary({ ...scores, mi_occupations: info })
  assert.equal(summary.noc21_name, 'General office support workers')
  assert.deepEqual(summary.scores, scores)
  assert.equal(summary.dynamic_change_pct, 25)
  assert.equal('mi_occupations' in summary, false)
})

test("toOccupationSummary : un métier écarté n'a pas de score général, avec la raison ; ses autres scores restent", () => {
  const row = { ...scores, demand_score: 98, unranked_reason: null, mi_occupations: info }
  const summary = toOccupationSummary(row, { '14100': 'code à vérifier : 59 % de ses offres visent un autre métier' })
  assert.equal(summary.scores.overall_score, null)
  assert.equal(summary.scores.unranked_reason, 'Code à vérifier : 59 % de ses offres visent un autre métier')
  assert.equal(summary.scores.demand_score, 98)
  // Un autre métier n'est pas touché
  assert.equal(toOccupationSummary(row, { '11201': 'x' }).scores.overall_score, 60)
})

test('toOccupationSummary : pas de Dynamique, pas de pourcentage', () => {
  const summary = toOccupationSummary({ ...scores, dynamic_ratio: null, mi_occupations: info })
  assert.equal(summary.dynamic_change_pct, null)
})

test('latestLoadPerMonth : garde le dernier chargement de chaque mois, mois récent en tête', () => {
  const run = (month, loaded_at, row_count) => ({ month, loaded_at, row_count })
  const result = latestLoadPerMonth([
    run('2026-09', '2026-11-20T10:00:00', 100),
    run('2026-10', '2026-11-20T10:00:00', 200),
    run('2026-09', '2026-11-28T09:00:00', 110), // rechargé : c'est lui qu'on garde
  ])
  assert.deepEqual(result.map(r => [r.month, r.row_count]), [['2026-10', 200], ['2026-09', 110]])
})

test('toBreakdown : parts du total, de la plus grande à la plus petite', () => {
  const result = toBreakdown([
    { label: 'Québec', n_postings: 30 },
    { label: 'Ontario', n_postings: 50 },
    { label: 'Alberta', n_postings: 20 },
  ])
  assert.deepEqual(result.map(r => r.label), ['Ontario', 'Québec', 'Alberta'])
  assert.deepEqual(result.map(r => r.share), [0.5, 0.3, 0.2])
})

test("toBreakdown : à égalité, ordre alphabétique ; sans offre, aucune division par 0", () => {
  const tied = toBreakdown([{ label: 'B', n_postings: 1 }, { label: 'A', n_postings: 1 }])
  assert.deepEqual(tied.map(r => r.label), ['A', 'B'])
  assert.deepEqual(toBreakdown([]), [])
  assert.equal(toBreakdown([{ label: 'A', n_postings: 0 }])[0].share, 0)
})

test('OCCUPATION_NOTES : chaque note porte sur un code CNP valide et n\'est pas vide', async () => {
  const { OCCUPATION_NOTES } = await import('./notes.ts')
  for (const [code, note] of Object.entries(OCCUPATION_NOTES)) {
    assert.ok(isValidNocCode(code), code)
    assert.ok(note.length > 20, code)
  }
})

test('toGroupComparison : garde la variante principale, aligne les groupes, calcule l\'évolution', () => {
  const row = (group_name, year, group_share, overrides = {}) => ({
    version: 'unique', variant: 'sans minimum', feer: 'toutes', group_name, year, group_share, ...overrides,
  })
  const result = toGroupComparison([
    row('témoin', 2026, 0.466), row('automatisable', 2026, 0.142),
    row('automatisable', 2023, 0.161), row('témoin', 2023, 0.435),
    row('automatisable', 2023, 0.9, { version: 'all' }),        // contrôle : ignoré
    row('automatisable', 2023, 0.9, { variant: 'minimum 200' }), // contrôle : ignoré
    row('automatisable', 2023, 0.9, { feer: '2' }),             // détail par FEER : ignoré
  ])
  assert.deepEqual(result.series, [
    { year: 2023, automatable: 0.161, control: 0.435 },
    { year: 2026, automatable: 0.142, control: 0.466 },
  ])
  assert.ok(Math.abs(result.automatableChangePct - (0.142 / 0.161 - 1) * 100) < 1e-9)
  assert.ok(result.controlChangePct > 0)
})

test('toGroupComparison : sans données, aucune évolution', () => {
  assert.deepEqual(toGroupComparison([]), { series: [], automatableChangePct: null, controlChangePct: null })
})

test('toTaskFamilies : métiers rattachés et triés, « autres » à la fin, Dynamique en %', () => {
  const family = (family_code, n_postings_12m, dynamic_ratio) => ({ family_code, n_postings_12m, dynamic_ratio })
  const member = (noc21_code, family_code, noc21_name) => ({ noc21_code, family_code, mi_occupations: { noc21_name } })
  const result = toTaskFamilies(
    [family('autres', 9000, 0.7), family('21', 5000, 0.85), family('14', 15000, null)],
    [member('14101', '14', 'Receptionists'), member('14110', '14', 'Data entry clerks'), member('21232', '21', 'Software')],
  )
  assert.deepEqual(result.map(f => f.family_code), ['14', '21', 'autres'])
  assert.deepEqual(result[0].occupations.map(o => o.noc21_name), ['Data entry clerks', 'Receptionists'])
  assert.equal(result[0].dynamic_change_pct, null)
  assert.ok(Math.abs(result[1].dynamic_change_pct - -15) < 1e-9)
  assert.deepEqual(result[2].occupations, [])
})

test('toIndexSeries : base 100 la première année', () => {
  const result = toIndexSeries([
    { year: 2023, automatable: 0.16, control: 0.40 },
    { year: 2026, automatable: 0.14, control: 0.44 },
    { year: 2027, automatable: null, control: 0.42 },
  ])
  assert.deepEqual(result[0], { year: 2023, automatable: 100, control: 100 })
  assert.ok(Math.abs(result[1].automatable - 87.5) < 1e-9)
  assert.ok(Math.abs(result[1].control - 110) < 1e-9)
  assert.equal(result[2].automatable, null)
  assert.deepEqual(toIndexSeries([]), [])
})

const job = (noc21_code, overall_score, n_postings_12m, dynamic_change_pct) => ({
  noc21_code, dynamic_change_pct, scores: { overall_score, n_postings_12m },
})
const list = [job('A', 70, 100, -10), job('B', null, 900, null), job('C', 80, 300, 5), job('D', 60, 200, -30)]

test('sortOccupations : par défaut, score général décroissant, non classés en bas, rang conservé', () => {
  const { rows, key, order } = sortOccupations(list, undefined, undefined)
  assert.deepEqual([key, order], ['score', 'desc'])
  assert.deepEqual(rows.map(r => [r.noc21_code, r.rank]), [['C', 1], ['A', 2], ['D', 3], ['B', null]])
})

test('sortOccupations : une autre colonne, dans les 2 sens, sans changer le rang', () => {
  const byPostings = sortOccupations(list, 'offres', 'desc').rows
  assert.deepEqual(byPostings.map(r => r.noc21_code), ['B', 'C', 'D', 'A'])
  assert.equal(byPostings[0].rank, null)  // B a le plus d'offres, mais reste non classé
  const fallingFirst = sortOccupations(list, 'evolution', 'asc').rows
  assert.deepEqual(fallingFirst.map(r => r.noc21_code), ['D', 'A', 'C', 'B'])  // B, sans valeur, en bas
})

test('sortOccupations : une clé ou un ordre inconnus reviennent au tri par défaut', () => {
  const { key, order } = sortOccupations(list, 'n_importe_quoi', 'zz')
  assert.deepEqual([key, order], ['score', 'desc'])
})

test('summarizeRobustness : plus faible Spearman et plus petit top 20, valeurs absentes ignorées', () => {
  const row = (spearman, top20_kept) => ({ comparison: 'c', scope: 's', n_occupations: 10, spearman, top20_kept })
  assert.deepEqual(
    summarizeRobustness([row(0.95, 19), row(0.82, null), row(null, 13)]),
    { minSpearman: 0.82, minTop20Kept: 13 },
  )
  assert.deepEqual(summarizeRobustness([]), { minSpearman: null, minTop20Kept: null })
})

// --- Recherche d'un métier (en-tête du MVP) -------------------------------------------------------

const named = [
  { noc21_code: '13110', noc21_name: 'Administrative assistants' },
  { noc21_code: '11102', noc21_name: 'Financial advisors' },
  { noc21_code: '12200', noc21_name: 'Accounting technicians and bookkeepers' },
  { noc21_code: '42201', noc21_name: 'Social and community service workers' },
]
const codes = rows => rows.map(o => o.noc21_code)

test('filterOccupations : une partie du nom, sans tenir compte des majuscules', () => {
  assert.deepEqual(codes(filterOccupations(named, 'ACCOUNT')), ['12200'])
  assert.deepEqual(codes(filterOccupations(named, 'assist')), ['13110'])
})

test('filterOccupations : le début du code', () => {
  assert.deepEqual(codes(filterOccupations(named, '111')), ['11102'])
  assert.deepEqual(codes(filterOccupations(named, '11')), ['11102'])
  assert.deepEqual(codes(filterOccupations(named, '102')), [])  // le code se lit depuis le début
})

test('filterOccupations : les accents et les espaces en trop ne comptent pas', () => {
  assert.deepEqual(codes(filterOccupations(named, '  sócial  ')), ['42201'])
  assert.deepEqual(codes(filterOccupations(named, 'community service')), ['42201'])
})

test('filterOccupations : une recherche vide renvoie tout, une recherche sans résultat rien', () => {
  assert.equal(filterOccupations(named, '').length, 4)
  assert.equal(filterOccupations(named, undefined).length, 4)
  assert.equal(filterOccupations(named, '   ').length, 4)
  assert.deepEqual(filterOccupations(named, 'astronaut'), [])
})

test('occupationsUrl : garde la recherche avec le tri, et l\'encode', () => {
  assert.equal(occupationsUrl({ tri: 'offres', ordre: 'asc' }), '/occupations?tri=offres&ordre=asc')
  assert.equal(occupationsUrl({ tri: 'offres', ordre: 'desc', q: 'admin & co' }),
    '/occupations?tri=offres&ordre=desc&q=admin+%26+co')
  assert.equal(occupationsUrl({ q: '  ' }), '/occupations')
  assert.equal(occupationsUrl({}), '/occupations')
})

test('chunk : des paquets de taille fixe, le dernier plus court, sans rien perdre', () => {
  const codes = Array.from({ length: 50 }, (_, i) => String(i))
  const parts = chunk(codes, 20)
  assert.deepEqual(parts.map(p => p.length), [20, 20, 10])
  assert.deepEqual(parts.flat(), codes)
  assert.deepEqual(chunk([], 20), [])
  assert.throws(() => chunk(codes, 0), /taille/)
})

const FAMILIES = [
  { noc21_code: '14100', family_code: '14', family_label: 'Soutien administratif et logistique' },
  { noc21_code: '14101', family_code: '14', family_label: 'Soutien administratif et logistique' },
  { noc21_code: '64400', family_code: 'autres', family_label: 'Autres métiers' },
  { noc21_code: '64409', family_code: 'autres', family_label: 'Autres métiers' },
  { noc21_code: '64410', family_code: 'autres', family_label: 'Autres métiers' },
  { noc21_code: '11100', family_code: '11', family_label: 'Professionnels de la finance et des affaires' },
]

test('familyChips : une famille par bouton, avec son nombre de métiers ; « Autres » en dernier', () => {
  assert.deepEqual(familyChips(FAMILIES), [
    { code: '14', label: 'Soutien administratif et logistique', n: 2 },
    { code: '11', label: 'Professionnels de la finance et des affaires', n: 1 },
    { code: 'autres', label: 'Autres métiers', n: 3 },  // la plus grande, mais en dernier
  ])
})

test('filterByFamily : les métiers de la famille choisie ; tous sans famille ou avec une famille inconnue', () => {
  const rows = ['14100', '11100', '64400', '99999'].map(noc21_code => ({ noc21_code }))
  assert.deepEqual(filterByFamily(rows, FAMILIES, '14').map(o => o.noc21_code), ['14100'])
  assert.deepEqual(filterByFamily(rows, FAMILIES, 'autres').map(o => o.noc21_code), ['64400'])
  assert.equal(filterByFamily(rows, FAMILIES, undefined).length, 4)
  assert.equal(filterByFamily(rows, FAMILIES, 'zz').length, 4)  // une adresse mal formée ne vide pas la liste
})

test('occupationsUrl : garde la famille avec le tri et la recherche', () => {
  assert.equal(occupationsUrl({ tri: 'offres', famille: '14' }), '/occupations?tri=offres&famille=14')
  assert.equal(occupationsUrl({ famille: '14', q: 'clerk' }), '/occupations?famille=14&q=clerk')
  assert.equal(occupationsUrl({ famille: '' }), '/occupations')
})
