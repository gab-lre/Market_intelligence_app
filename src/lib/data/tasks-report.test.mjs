// Tests du rapport « Tâches automatisables encore demandées » (page Tâches en index des fiches), sur la
// vraie édition (report-edition.json) et les vraies fiches (occupation-profiles.json, typées avec oasis-duties.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OCCUPATION_NOTES } from './notes.ts'
import { profileViews } from './occupation-profile.ts'
import { buildTasksReport, checkTaskClaims } from './tasks-report.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const EDITION = read('./report-edition.json')
const { duties } = read('./oasis-duties.json')
const profiles = profileViews(read('./occupation-profiles.json').profiles, duties)
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables → espaces simples
const copy = () => structuredClone(EDITION)
const withOccupation = (e, code, change) => {
  Object.assign(e.showcase.occupations.find(o => o.noc21_code === code), change)
  return e
}
const report = buildTasksReport(EDITION, profiles)
const shown = report.topTasks.flatMap(t => t.occupations)
// Les métiers classés qui ont une intervention de ce type, du plus au moins demandé
const ranked = EDITION.showcase.occupations.filter(o => o.overall_score !== null && o.noc21_code !== '11201')
const rankingDoers = type => ranked
  .filter(o => (profiles[o.noc21_code]?.interventions ?? []).some(i => i.taskType === type))
  .sort((a, b) => b.n_postings_12m - a.n_postings_12m || a.noc21_code.localeCompare(b.noc21_code))
  .map(o => o.noc21_code)

test("buildTasksReport : tout est vrai en décembre 2026 ; une affirmation fausse fait refuser l'édition", () => {
  assert.deepEqual(checkTaskClaims(EDITION, profiles), [])
  assert.equal(report.title, 'Tâches automatisables encore demandées')
  assert.match(plain(report.subtitle), /^Édition de décembre 2026 · offres du Guichet-Emplois/)
  const e = copy()
  e.trend.control_change_pct = -1
  assert.throws(() => buildTasksReport(e, profiles), /gap_opposite/)
})

test("L'essentiel : 4 lignes ; les métiers classés sont définis dès la 1re", () => {
  assert.equal(report.essentials.length, 4)
  assert.equal(plain(report.essentials[0]),
    'Parmi les 47 métiers classés (les métiers suivis qui ont un score général, hors code à vérifier), 40 ont ' +
    'au moins une tâche automatisable sur leur fiche ; ils ont publié 49 945 offres sur les 12 derniers mois.')
})

test("L'essentiel : il nomme toutes les tâches dont les métiers publient plus d'1 offre sur 3, et seulement elles", () => {
  const line = plain(report.essentials[1])
  assert.match(line, new RegExp('^Les 3 tâches les plus demandées sont « Documents et rapports », « Demandes ' +
    "et courrier » et « Rendez-vous et horaires » : pour chacune, les métiers qui la font publient plus d'1 " +
    "offre sur 3 de celles des métiers classés\\. "))
  assert.ok(!line.includes('Facturation'))  // la 4e reste sous 1 offre sur 3
  assert.match(line, /5 des 10 tâches ont un signal fort : au moins 1 offre sur 4 des métiers classés\.$/)
  const bigger = copy()  // un métier classé sans tâche automatisable, qui double le total
  bigger.showcase.occupations.push({ ...bigger.showcase.occupations.find(o => o.noc21_code === '21232'),
    noc21_code: '99999', n_postings_12m: 60000 })
  assert.ok(checkTaskClaims(bigger, profiles).includes('several_over_third'))
})

test("L'essentiel : toutes les tâches reculent, et le texte nomme celle qui recule le moins", () => {
  assert.equal(plain(report.essentials[2]),
    'Pour les 10 tâches, la part des offres des métiers qui les font baisse sur un an : encore demandées ne ' +
    'veut pas dire en hausse. « Programmation et tests » recule le moins.')
  const rising = copy()
  for (const o of rising.showcase.occupations) {  // les métiers de la programmation montent
    if ((profiles[o.noc21_code]?.tasks ?? []).some(t => t.type === 'programmation')) o.change_pct = 50
  }
  assert.ok(checkTaskClaims(rising, profiles).includes('all_decline'))
})

test("L'essentiel : le secteur, connu pour une minorité des offres, et le domaine des tâches de tête", () => {
  const line = plain(report.essentials[3])
  assert.match(line, /^Le secteur d'activité n'est connu que pour 23 % des offres des métiers classés/)
  assert.match(line, /« Administration et finance spécialisées » est le premier domaine de la tâche la plus demandée\.$/)
  const known = copy()
  for (const o of known.showcase.occupations) o.n_direct_postings = o.n_postings_12m
  assert.ok(checkTaskClaims(known, profiles).includes('sector_mostly_unknown'))
})

test('Le classement : les 10 tâches, avec leur demande, leur signal, leur tendance et leur premier domaine', () => {
  assert.deepEqual(report.table.map(r => r.type), ['documents', 'demandes', 'planification', 'facturation',
    'saisie', 'classement', 'commandes', 'donnees', 'verification', 'programmation'])
  assert.deepEqual(report.table[0], { type: 'documents', rank: 1, label: 'Documents et rapports', demand: 27726,
    nOccupations: 24, signal: 'fort', trendPct: report.table[0].trendPct, domain: report.table[0].domain })
  assert.ok(report.table[0].trendPct < -20)
  assert.equal(report.table[9].signal, 'faible')
})

test('Les 5 tâches les plus demandées : 2 métiers chacune, de préférence pas encore cités, avec leur intervention', () => {
  assert.deepEqual(report.topTasks.map(t => t.type), ['documents', 'demandes', 'planification', 'facturation', 'saisie'])
  assert.ok(report.topTasks.every(t => t.occupations.length === 2 && t.occupations[0].code !== t.occupations[1].code))
  for (const t of report.topTasks) {
    for (const o of t.occupations) {
      // L'intervention et la tâche viennent de la fiche du métier, pour ce type
      assert.equal(o.intervention.taskType, t.type, `${t.type}:${o.code}`)
      assert.ok(profiles[o.code].interventions.includes(o.intervention), `${t.type}:${o.code}`)
      assert.equal(o.task, o.intervention.taskName)
    }
  }
  // Les 2 métiers les plus demandés qui ont une intervention pour cette tâche
  const top = report.topTasks[0]
  const candidates = rankingDoers('documents')
  assert.deepEqual(top.occupations.map(o => o.code), candidates.slice(0, 2))
  // Sans intervention pour les Documents, l'affirmation tombe
  const none = Object.fromEntries(Object.entries(profiles).map(([code, v]) =>
    [code, { ...v, interventions: v.interventions.filter(i => i.taskType !== 'documents') }]))
  assert.ok(checkTaskClaims(EDITION, none).includes('top_tasks_have_interventions'))
})

test('Les 5 tâches : un métier déjà cité laisse la place à un autre, s\'il y en a un', () => {
  const codes = shown.map(o => o.code)
  const repeated = codes.filter((c, i) => codes.indexOf(c) !== i)
  // Un métier n'est cité 2 fois que si la tâche n'avait pas 2 autres candidats
  for (const t of report.topTasks) {
    const before = new Set(report.topTasks.slice(0, report.topTasks.indexOf(t)).flatMap(x => x.occupations.map(o => o.code)))
    const fresh = rankingDoers(t.type).filter(c => !before.has(c))
    if (fresh.length >= 2) assert.ok(t.occupations.every(o => !before.has(o.code)), t.type)
  }
  assert.ok(repeated.length <= 2)
})

test("Les 5 tâches : l'introduction dit la règle et compte les approches des interventions", () => {
  const intro = plain(report.topTasksIntro)
  assert.match(intro, /les 2 plus demandés qui ont une intervention pour cette tâche et ne sont pas déjà cités plus haut \(à défaut, les plus demandés de ceux déjà cités\)/)
  const counts = intro.match(/Sur les (\d+) interventions des métiers classés, (\d+) s'appuient sur un outil existant, (\d+) sur un assistant IA et (\d+) sur l'automatisation d'un processus/)
  assert.ok(counts, intro)
  assert.equal(counts.slice(2).reduce((sum, n) => sum + Number(n), 0), Number(counts[1]))
  assert.ok(Number(counts[1]) > 0)
})

test("L'encadré : 11201, la tâche où ses offres auraient compté, et une note à jour", () => {
  assert.equal(report.excluded.length, 1)
  const box = report.excluded[0]
  assert.equal(box.code, '11201')
  assert.match(plain(box.text), /^Professional occupations in business management consulting \(11201\)\. 1 912 de ses 3 241 offres/)
  assert.match(plain(box.text), /ses offres compteraient dans « Vérification et contrôle »/)
  assert.match(box.text, /ses scores ne changent pas/)
  const moved = withOccupation(copy(), '11201', { n_postings_12m: 3000 })
  assert.ok(checkTaskClaims(moved, profiles).includes('excluded_note_current'))
})

test('Un métier avec une note de lecture porte un astérisque, expliqué en bas de page', () => {
  // Cette édition : 32124 (note de lecture) est cité pour la Saisie
  assert.deepEqual(shown.filter(o => o.name.endsWith('*')).map(o => o.code), ['32124'])
  assert.ok(shown.every(o => o.name.endsWith('*') === (o.code in OCCUPATION_NOTES)))
  assert.ok(report.footnotes.some(f => f.startsWith('*')))
  // Sans lui, ni astérisque ni note
  const without = copy()
  without.showcase.occupations = without.showcase.occupations.filter(o => o.noc21_code !== '32124')
  const r = buildTasksReport(without, profiles)
  assert.ok(r.topTasks.flatMap(t => t.occupations).every(o => !o.name.endsWith('*')))
  assert.ok(!r.footnotes.some(f => f.startsWith('*')))
})

test('Le contexte et « Ce que ces données ne disent pas » : le recul, sa limite, et la valeur d\'une intervention', () => {
  assert.match(plain(report.context), /Depuis novembre 2025, elle recule chaque mois\. /)
  assert.ok(report.notSaid.some(s => /Ce que vaut une intervention/.test(s) && /ni des coûts, ni des outils déjà en place, ni de la faisabilité/.test(s)))
  assert.ok(report.notSaid.some(s => /une offre ne décrit pas les tâches du poste/.test(s)))
  assert.ok(report.footnotes.some(f => /Tâches et interventions : rédigées par Claude/.test(plain(f))))
  assert.ok(!report.footnotes.some(f => /proposition|citées telles quelles/i.test(f)))
})

test("Le texte écrit par l'app : ni consigne ni cause, et une espace insécable avant « : », « % », « » » et après « « »", () => {
  const written = [report.title, report.subtitle, ...report.essentials, report.topTasksIntro, report.context,
    ...shown.map(o => o.name), ...report.excluded.map(x => x.text),  // les tâches OaSIS sont citées telles quelles
    ...report.notSaid, ...report.footnotes].join('\n')
  assert.doesNotMatch(written, /recommand|il faut|devrait|à cause|parce que|grâce à/i)
  assert.doesNotMatch(written, / [:%»]|« /)
})
