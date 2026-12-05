// Tests du classement des tâches (refonte « Tâches ») : demande, signal, tendance, domaines,
// secteurs et choix des métiers qui reçoivent une proposition. Sur la vraie édition (report-edition.json)
// et les vraies tâches OaSIS (oasis-duties.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  SIGNAL_MEDIUM, SIGNAL_STRONG, buildTaskRanking, describeTrends, editionTaskOccupations, proposalKey,
  selectForProposal, taskSignal, taskTrend, toTaskOccupation, topTasks, trendDirection,
} from './tasks.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const edition = read('./report-edition.json')
const occupations = editionTaskOccupations(edition)
const ranking = buildTaskRanking(occupations, duties, {})
const task = type => ranking.tasks.find(t => t.type === type)

test('buildTaskRanking : les 10 types, du plus demandé au moins demandé', () => {
  assert.deepEqual(ranking.tasks.map(t => t.type), [
    'documents', 'planification', 'demandes', 'saisie', 'facturation', 'classement', 'donnees',
    'commandes', 'verification', 'programmation'])
  assert.deepEqual(ranking.tasks.map(t => t.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.equal(task('documents').demand, 29186)
  assert.equal(task('documents').nOccupations, 26)
  assert.equal(task('programmation').demand, 3321)
})

test('buildTaskRanking : 47 métiers classés hors 11201, dont 40 avec au moins une tâche répétitive', () => {
  assert.equal(ranking.nRanked, 47)
  assert.equal(ranking.totalDemand, 56319)
  assert.equal(ranking.nWithTasks, 40)
  assert.equal(ranking.demandWithTasks, 49945)
  const codes = ranking.tasks.flatMap(t => t.occupations.map(o => o.code))
  for (const code of ['11201', '14110', '64400']) assert.ok(!codes.includes(code), code)  // écarté, non classés
})

test('buildTaskRanking : un métier compte une fois par tâche, même avec plusieurs tâches du type', () => {
  for (const t of ranking.tasks) {
    const codes = t.occupations.map(o => o.code)
    assert.equal(new Set(codes).size, codes.length, t.type)
    assert.equal(t.demand, t.occupations.reduce((sum, o) => sum + o.n12m, 0), t.type)
    assert.deepEqual(t.occupations.map(o => o.n12m), [...t.occupations.map(o => o.n12m)].sort((a, b) => b - a))
  }
  const line = task('saisie').occupations.find(o => o.code === '14111')
  assert.ok(line.duties.length >= 2)  // 14111 a plusieurs tâches de saisie : toutes gardées, citées telles quelles
  assert.ok(line.duties.every(d => duties['14111'].includes(d)))
})

test('taskSignal : fort à partir de 25 % des offres des métiers classés, moyen à partir de 10 %', () => {
  assert.equal(SIGNAL_STRONG, 0.25)
  assert.equal(SIGNAL_MEDIUM, 0.10)
  assert.equal(taskSignal(0.25), 'fort')
  assert.equal(taskSignal(0.2499), 'moyen')
  assert.equal(taskSignal(0.10), 'moyen')
  assert.equal(taskSignal(0.0999), 'faible')
  assert.deepEqual(ranking.tasks.map(t => t.signal), [
    'fort', 'fort', 'fort', 'fort', 'fort', 'fort', 'fort', 'moyen', 'moyen', 'faible'])
  assert.equal(task('documents').share, 29186 / 56319)
})

test('taskTrend : la Dynamique des métiers pondérée par leurs offres un an plus tôt = le ratio des sommes', () => {
  // 2 métiers ; T3 et Tprev : toutes les offres du marché sur les 2 périodes
  const [T3, Tprev] = [1000, 800]
  const a = { n3: 30, nPrev3m: 40 }, b = { n3: 90, nPrev3m: 60 }
  const pct = o => 100 * ((o.n3 / T3) / (o.nPrev3m / Tprev) - 1)
  const expected = 100 * (((a.n3 + b.n3) / T3) / ((a.nPrev3m + b.nPrev3m) / Tprev) - 1)
  const trend = taskTrend([{ ...a, changePct: pct(a) }, { ...b, changePct: pct(b) }])
  assert.ok(Math.abs(trend - expected) < 1e-9, `${trend} ≠ ${expected}`)
  // Un métier sans Dynamique ne compte pas ; aucun : pas de tendance
  assert.equal(taskTrend([{ nPrev3m: 40, changePct: 10 }, { nPrev3m: 50, changePct: null }]), 10)
  assert.equal(taskTrend([{ nPrev3m: 50, changePct: null }]), null)
})

test('trendDirection : stable entre −5 % et +5 % (exclus)', () => {
  assert.equal(trendDirection(4.9), 'stable')
  assert.equal(trendDirection(-4.9), 'stable')
  assert.equal(trendDirection(5), 'hausse')
  assert.equal(trendDirection(-5), 'recul')
  assert.equal(trendDirection(null), null)
  // Cette édition : toutes les tâches reculent sur un an, la programmation le moins
  assert.ok(ranking.tasks.every(t => trendDirection(t.trendPct) === 'recul'))
  const least = [...ranking.tasks].sort((x, y) => y.trendPct - x.trendPct)[0]
  assert.equal(least.type, 'programmation')
})

test('buildTaskRanking : les domaines et les secteurs, en parts des offres de la tâche', () => {
  for (const t of ranking.tasks) {
    const total = t.domains.reduce((sum, d) => sum + d.share, 0)
    assert.ok(Math.abs(total - 1) < 1e-9, t.type)
    assert.deepEqual(t.domains.map(d => d.share), [...t.domains.map(d => d.share)].sort((a, b) => b - a))
    assert.ok(t.sectors.length <= 3)
    assert.ok(t.sectorKnownShare > 0 && t.sectorKnownShare < 1, t.type)  // les sites partenaires n'en donnent pas
  }
  assert.equal(task('saisie').domains[0].label, 'Soutien administratif et logistique')
})

test('selectForProposal : les 5 métiers qui pèsent le plus, plus ceux dont la part monte d\'au moins 5 %', () => {
  const lines = [
    { code: 'a', n12m: 900, changePct: -20 }, { code: 'b', n12m: 800, changePct: null },
    { code: 'c', n12m: 700, changePct: -1 }, { code: 'd', n12m: 600, changePct: -9 },
    { code: 'e', n12m: 500, changePct: 2 }, { code: 'f', n12m: 400, changePct: 4.9 },
    { code: 'g', n12m: 300, changePct: 5 }, { code: 'h', n12m: 100, changePct: 40 },
  ]
  assert.deepEqual([...selectForProposal(lines)].sort(), ['a', 'b', 'c', 'd', 'e', 'g', 'h'])
  // Cette édition : 55 couples tâche × métier
  const selected = ranking.tasks.flatMap(t => t.occupations.filter(o => o.selected))
  assert.equal(selected.length, 55)
  const documents = task('documents').occupations.filter(o => o.selected).map(o => o.code)
  for (const code of ['21232', '72024', '92101', '41201']) assert.ok(documents.includes(code), code)  // en hausse
})

test('buildTaskRanking : chaque métier retenu reçoit sa proposition, s\'il en a une', () => {
  const proposal = {
    tasks_hash: 'x', approach: 'outil', application: 'Logiciel comptable', proposal: 'p',
    automatable: 'partie', human: 'h',
  }
  const withOne = buildTaskRanking(occupations, duties, { [proposalKey('saisie', '14101')]: proposal })
  const saisie = withOne.tasks.find(t => t.type === 'saisie')
  assert.deepEqual(saisie.occupations.find(o => o.code === '14101').proposal, proposal)
  assert.ok(saisie.occupations.filter(o => o.code !== '14101').every(o => o.proposal === null))
  assert.equal(proposalKey('saisie', '14101'), 'saisie:14101')
})

test('toTaskOccupation : un métier lu dans Supabase, avec sa famille et ses secteurs', () => {
  const summary = {
    noc21_code: '14111', noc21_name: 'Data entry clerks', dynamic_change_pct: -12.5,
    scores: { n_postings_12m: 290, n_postings_prev_3m: 80, overall_score: 47 },
  }
  const sectors = [{ sector: 'Finance', n_postings: 30 }, { sector: 'Health care', n_postings: 10 }]
  assert.deepEqual(toTaskOccupation(summary, 'Soutien administratif et logistique', sectors), {
    code: '14111', name: 'Data entry clerks', family: 'Soutien administratif et logistique',
    n12m: 290, nPrev3m: 80, changePct: -12.5, ranked: true, nDirect: 40,
    sectors: [{ label: 'Finance', n: 30 }, { label: 'Health care', n: 10 }],
  })
  const unranked = toTaskOccupation({ ...summary, scores: { ...summary.scores, overall_score: null, n_postings_12m: null } }, null, [])
  assert.equal(unranked.ranked, false)
  assert.equal(unranked.n12m, 0)
})

test('describeTrends : une phrase sur les tendances, sans dire plus que les chiffres', () => {
  const plain = text => text.replace(/\u00a0/g, ' ')
  assert.equal(plain(describeTrends(ranking.tasks)),
    'Toutes les tâches reculent sur un an. Celle qui recule le moins : Programmation et tests (−6 %).')
  const mixed = [{ label: 'A', trendPct: 8 }, { label: 'B', trendPct: -2 }, { label: 'C', trendPct: -30 },
    { label: 'D', trendPct: null }]
  assert.equal(plain(describeTrends(mixed)), 'Sur un an : 1 tâche en hausse, 1 stable et 1 en recul.')
})

test('topTasks : les 5 premières tâches, sans le détail par métier (le tableau de bord)', () => {
  const top = topTasks(ranking.tasks)
  assert.deepEqual(top.map(t => t.type), ['documents', 'planification', 'demandes', 'saisie', 'facturation'])
  assert.deepEqual(top[0], { type: 'documents', label: task('documents').label, rank: 1, demand: 29186,
    nOccupations: 26, signal: 'fort' })
  assert.equal(topTasks(ranking.tasks, 3).length, 3)
})
