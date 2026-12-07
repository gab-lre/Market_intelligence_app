// Tests du classement des tâches (page Tâches en index des fiches) : demande, signal, tendance, domaines,
// secteurs, et les tâches et interventions des fiches rangées sous chaque type. Sur la vraie édition
// (report-edition.json) et les vraies fiches (occupation-profiles.json, typées avec oasis-duties.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { profileViews } from './occupation-profile.ts'
import { classifyDuty } from './opportunity.ts'
import {
  SIGNAL_MEDIUM, SIGNAL_STRONG, buildTaskRanking, describeTrends, editionTaskOccupations,
  taskLines, taskSignal, taskTrend, toTaskOccupation, topTasks, trendDirection,
} from './tasks.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const { duties } = read('./oasis-duties.json')
const profiles = profileViews(read('./occupation-profiles.json').profiles, duties)
const edition = read('./report-edition.json')
const occupations = editionTaskOccupations(edition)
const ranking = buildTaskRanking(occupations, profiles)
const task = type => ranking.tasks.find(t => t.type === type)

test('buildTaskRanking : les 10 types, du plus demandé au moins demandé', () => {
  assert.deepEqual(ranking.tasks.map(t => t.type), [
    'documents', 'demandes', 'planification', 'facturation', 'saisie', 'classement', 'commandes',
    'donnees', 'verification', 'programmation'])
  assert.deepEqual(ranking.tasks.map(t => t.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.equal(task('documents').demand, 27726)
  assert.equal(task('documents').nOccupations, 24)
  assert.equal(task('saisie').demand, 14466)
  assert.equal(task('programmation').demand, 3321)
})

test('buildTaskRanking : 47 métiers classés hors 11201, dont 40 avec au moins une tâche automatisable', () => {
  assert.equal(ranking.nRanked, 47)
  assert.equal(ranking.totalDemand, 56319)
  assert.equal(ranking.nWithTasks, 40)
  assert.equal(ranking.demandWithTasks, 49945)
  const codes = ranking.tasks.flatMap(t => t.occupations.map(o => o.code))
  // 11201 est écarté et 14110, 64400 ne sont pas classés : rangés nulle part, même avec une fiche
  for (const code of ['11201', '14110', '64400']) assert.ok(!codes.includes(code), code)
  assert.ok(profiles['11201'].tasks.length > 0)
})

test('buildTaskRanking : un métier rangé sous un type a, sur sa fiche, une tâche de ce type', () => {
  for (const t of ranking.tasks) {
    for (const o of t.occupations) {
      const own = profiles[o.code].tasks.filter(x => x.type === t.type).map(x => x.name)
      assert.ok(own.length > 0, `${t.type} : ${o.code}`)
      assert.deepEqual(o.tasks, own, `${t.type} : ${o.code}`)
      assert.ok(o.interventions.every(i => i.taskType === t.type), `${t.type} : ${o.code}`)
    }
  }
  // OaSIS donne à 14100 une tâche de commande, mais sa fiche ne la reprend pas
  assert.ok(duties['14100'].some(d => classifyDuty(d) === 'commandes'))
  assert.ok(!task('commandes').occupations.some(o => o.code === '14100'))
})

test("buildTaskRanking : un métier sans intervention pour ce type reste listé, sans intervention", () => {
  const line = task('classement').occupations.find(o => o.code === '13110')
  assert.ok(line)
  assert.ok(line.tasks.length > 0)
  assert.deepEqual(line.interventions, [])
})

test('buildTaskRanking : un métier compte une fois par tâche, même avec plusieurs tâches du type', () => {
  for (const t of ranking.tasks) {
    const codes = t.occupations.map(o => o.code)
    assert.equal(new Set(codes).size, codes.length, t.type)
    assert.equal(t.demand, t.occupations.reduce((sum, o) => sum + o.n12m, 0), t.type)
    assert.deepEqual(t.occupations.map(o => o.n12m), [...t.occupations.map(o => o.n12m)].sort((a, b) => b - a))
  }
  // 14111 a 2 tâches de saisie sur sa fiche : les 2 noms sont gardés, le métier compte une fois
  const line = task('saisie').occupations.find(o => o.code === '14111')
  assert.equal(line.tasks.length, 2)
})

test('taskSignal : fort à partir de 25 % des offres des métiers classés, moyen à partir de 10 %', () => {
  assert.equal(SIGNAL_STRONG, 0.25)
  assert.equal(SIGNAL_MEDIUM, 0.10)
  assert.equal(taskSignal(0.25), 'fort')
  assert.equal(taskSignal(0.2499), 'moyen')
  assert.equal(taskSignal(0.10), 'moyen')
  assert.equal(taskSignal(0.0999), 'faible')
  assert.deepEqual(ranking.tasks.map(t => t.signal), [
    'fort', 'fort', 'fort', 'fort', 'fort', 'moyen', 'moyen', 'moyen', 'moyen', 'faible'])
  assert.equal(task('documents').share, 27726 / 56319)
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
  assert.equal(task('saisie').domains[0].label, 'Adjoints administratifs et logistique')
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
  assert.deepEqual(top.map(t => t.type), ['documents', 'demandes', 'planification', 'facturation', 'saisie'])
  assert.deepEqual(top[0], { type: 'documents', label: task('documents').label, rank: 1, demand: 27726,
    nOccupations: 24, signal: 'fort' })
  assert.equal(topTasks(ranking.tasks, 3).length, 3)
})

test("taskLines : chaque intervention reste à côté de la tâche qu'elle vise", () => {
  // 12200 a 2 tâches « documents » et une seule intervention pour elles : elle ne vise que l'une des 2
  const line = task('documents').occupations.find(o => o.code === '12200')
  const lines = taskLines(line)
  assert.deepEqual(lines.map(l => l.task), line.tasks)
  assert.deepEqual(lines.map(l => l.interventions.length).sort(), [0, 1])
  for (const l of lines) assert.ok(l.interventions.every(i => i.taskName === l.task))
  // Toutes les interventions du métier sont montrées, une seule fois
  for (const t of ranking.tasks) {
    for (const o of t.occupations) {
      assert.equal(taskLines(o).flatMap(l => l.interventions).length, o.interventions.length, `${t.type}:${o.code}`)
    }
  }
})
