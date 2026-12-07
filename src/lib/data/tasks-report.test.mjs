// Tests du rapport « Tâches automatisables encore demandées » (refonte « Tâches »), sur la vraie
// édition (report-edition.json), les vraies tâches (oasis-duties.json) et les vraies propositions.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { classifyDuty } from './opportunity.ts'
import { buildTasksReport, checkTaskClaims } from './tasks-report.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const EDITION = read('./report-edition.json')
const { duties } = read('./oasis-duties.json')
const { proposals } = read('./task-proposals.json')
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables → espaces simples
const copy = () => structuredClone(EDITION)
const withOccupation = (e, code, change) => {
  Object.assign(e.showcase.occupations.find(o => o.noc21_code === code), change)
  return e
}
const report = buildTasksReport(EDITION, duties, proposals)
const shown = report.topTasks.flatMap(t => t.occupations)

test("buildTasksReport : tout est vrai en décembre 2026 ; une affirmation fausse fait refuser l'édition", () => {
  assert.deepEqual(checkTaskClaims(EDITION, duties, proposals), [])
  assert.equal(report.title, 'Tâches automatisables encore demandées')
  assert.match(plain(report.subtitle), /^Édition de décembre 2026 · offres du Guichet-Emplois/)
  const e = copy()
  e.trend.control_change_pct = -1
  assert.throws(() => buildTasksReport(e, duties, proposals), /gap_opposite/)
})

test("L'essentiel : 4 lignes ; les métiers classés sont définis dès la 1re", () => {
  assert.equal(report.essentials.length, 4)
  assert.equal(plain(report.essentials[0]),
    'Parmi les 47 métiers classés (les métiers suivis qui ont un score général, hors code à vérifier), 40 ont ' +
    'au moins une tâche répétitive dans leur description officielle (OaSIS) ; ils ont publié 49 945 offres sur ' +
    'les 12 derniers mois.')
})

test("L'essentiel : il nomme toutes les tâches dont les métiers publient plus d'1 offre sur 3, et seulement elles", () => {
  const line = plain(report.essentials[1])
  // Demandes et courrier (3e) et Saisie (4e) ont presque la même demande : les 2 sont nommées
  assert.match(line, new RegExp('^Les 4 tâches les plus demandées sont « Documents et rapports », « Rendez-vous ' +
    "et horaires », « Demandes et courrier » et « Saisie et enregistrement » : pour chacune, les métiers qui la " +
    "font publient plus d'1 offre sur 3 de celles des métiers classés\\. "))
  assert.ok(!line.includes('Facturation'))  // la 5e reste sous 1 offre sur 3
  assert.match(line, /7 des 10 tâches ont un signal fort : au moins 1 offre sur 4 des métiers classés\.$/)
  const bigger = copy()  // un métier classé sans tâche répétitive, qui double le total
  bigger.showcase.occupations.push({ ...bigger.showcase.occupations.find(o => o.noc21_code === '21232'),
    noc21_code: '99999', n_postings_12m: 60000 })
  assert.ok(checkTaskClaims(bigger, duties, proposals).includes('several_over_third'))
})

test("L'essentiel : toutes les tâches reculent, et le texte nomme celle qui recule le moins", () => {
  assert.equal(plain(report.essentials[2]),
    'Pour les 10 tâches, la part des offres des métiers qui les font baisse sur un an : encore demandées ne ' +
    'veut pas dire en hausse. « Programmation et tests » recule le moins.')
  const rising = copy()
  for (const o of rising.showcase.occupations) {  // les métiers de la programmation montent
    if ((duties[o.noc21_code] ?? []).some(d => classifyDuty(d) === 'programmation')) o.change_pct = 50
  }
  assert.ok(checkTaskClaims(rising, duties, proposals).includes('all_decline'))
})

test("L'essentiel : le secteur, connu pour une minorité des offres, et le domaine des tâches de tête", () => {
  const line = plain(report.essentials[3])
  assert.match(line, /^Le secteur d'activité n'est connu que pour 23 % des offres des métiers classés/)
  assert.match(line, /« Soutien administratif et logistique » est le premier domaine des 5 tâches les plus demandées\.$/)
  const known = copy()
  for (const o of known.showcase.occupations) o.n_direct_postings = o.n_postings_12m
  assert.ok(checkTaskClaims(known, duties, proposals).includes('sector_mostly_unknown'))
})

test('Le classement : les 10 tâches, avec leur demande, leur signal, leur tendance et leur premier domaine', () => {
  assert.deepEqual(report.table.map(r => r.type), ['documents', 'planification', 'demandes', 'saisie',
    'facturation', 'classement', 'donnees', 'commandes', 'verification', 'programmation'])
  assert.deepEqual(report.table[0], { type: 'documents', rank: 1, label: 'Documents et rapports', demand: 29186,
    nOccupations: 26, signal: 'fort', trendPct: report.table[0].trendPct, domain: 'Soutien administratif et logistique' })
  assert.ok(report.table[0].trendPct < -20)
  assert.equal(report.table[9].signal, 'faible')
})

test('Les 5 tâches les plus demandées : 2 métiers chacune, de préférence pas encore cités, avec leur proposition', () => {
  assert.deepEqual(report.topTasks.map(t => t.type), ['documents', 'planification', 'demandes', 'saisie', 'facturation'])
  assert.ok(report.topTasks.every(t => t.occupations.length === 2 && t.occupations[0].code !== t.occupations[1].code))
  assert.deepEqual(report.topTasks[0].occupations.map(o => o.code), ['12200', '11100'])  // les 2 plus demandés
  assert.deepEqual(report.topTasks[1].occupations.map(o => o.code), ['14101', '13110'])
  assert.deepEqual(report.topTasks[2].occupations.map(o => o.code), ['14200', '14100'])  // 14101 et 13110 déjà cités
  // La Facturation n'a qu'un métier retenu pas encore cité (14404) : le plus demandé des autres complète
  assert.deepEqual(report.topTasks[4].occupations.map(o => o.code), ['14101', '14404'])
  const codes = shown.map(o => o.code)
  assert.deepEqual(codes.filter((c, i) => codes.indexOf(c) !== i), ['14101'])
  for (const t of report.topTasks) {
    for (const o of t.occupations) {
      assert.equal(o.proposal, proposals[`${t.type}:${o.code}`], `${t.type}:${o.code}`)
      assert.ok(duties[o.code].some(d => classifyDuty(d) === t.type && d.includes(o.duty.slice(1, 30))))
    }
  }
  const none = Object.fromEntries(Object.entries(proposals).filter(([key]) => !key.startsWith('documents:')))
  assert.ok(checkTaskClaims(EDITION, duties, none).includes('top_tasks_have_proposals'))
})

test("Les 5 tâches : l'introduction dit la règle et compte les approches des propositions", () => {
  const intro = plain(report.topTasksIntro)
  // La règle dite est celle du code : seuls les métiers retenus pour une proposition sont candidats
  assert.match(intro, /Ce sont, parmi les métiers retenus pour une proposition \(les 5 qui pèsent le plus dans la tâche et ceux dont la part des offres monte d'au moins 5 % sur un an\), les 2 plus demandés qui ne sont pas déjà cités plus haut \(à défaut, les plus demandés de ceux déjà cités\)/)
  const counts = intro.match(/(\d+) s'appuient sur un outil existant, (\d+) sur un assistant IA et (\d+) sur l'automatisation d'un processus/)
  assert.ok(counts, intro)
  assert.equal(counts.slice(1).reduce((sum, n) => sum + Number(n), 0), 55)
})

test("L'encadré : 11201, la tâche où ses offres auraient compté, et une note à jour", () => {
  assert.equal(report.excluded.length, 1)
  const box = report.excluded[0]
  assert.equal(box.code, '11201')
  assert.match(plain(box.text), /^Professional occupations in business management consulting \(11201\)\. 1 912 de ses 3 241 offres/)
  assert.match(plain(box.text), /ses offres compteraient dans « Vérification et contrôle »/)
  assert.match(box.text, /ses scores ne changent pas/)
  const moved = withOccupation(copy(), '11201', { n_postings_12m: 3000 })
  assert.ok(checkTaskClaims(moved, duties, proposals).includes('excluded_note_current'))
})

test('Un métier avec une note de lecture porte un astérisque, expliqué en bas de page', () => {
  assert.ok(shown.every(o => !o.name.endsWith('*')))
  assert.ok(!report.footnotes.some(f => f.startsWith('*')))
  // 32124 (note de lecture) : sa part monte, il est retenu pour la Facturation et y a une proposition
  const noted = withOccupation(copy(), '32124', { change_pct: 10 })
  const withNoted = { ...proposals, 'facturation:32124': proposals['facturation:14101'] }
  const r = buildTasksReport(noted, duties, withNoted)
  assert.ok(r.topTasks.flatMap(t => t.occupations).some(o => o.code === '32124' && o.name.endsWith('*')))
  assert.ok(r.footnotes.some(f => f.startsWith('*')))
})

test('Le contexte et « Ce que ces données ne disent pas » : le recul, sa limite, et la valeur d\'une proposition', () => {
  assert.match(plain(report.context), /Depuis novembre 2025, elle recule chaque mois\. /)
  assert.ok(report.notSaid.some(s => /Ce que vaut une proposition/.test(s) && /ni des coûts, ni des outils déjà en place, ni de la faisabilité/.test(s)))
  assert.ok(report.notSaid.some(s => /une offre ne décrit pas les tâches du poste/.test(s)))
  assert.ok(report.footnotes.some(f => /estimation de l’IA/.test(f)))
})

test("Le texte écrit par l'app : ni consigne ni cause, et une espace insécable avant « : », « % », « » » et après « « »", () => {
  const written = [report.title, report.subtitle, ...report.essentials, report.topTasksIntro, report.context,
    ...shown.map(o => o.name), ...report.excluded.map(x => x.text),  // les tâches OaSIS sont citées telles quelles
    ...report.notSaid, ...report.footnotes].join('\n')
  assert.doesNotMatch(written, /recommand|il faut|devrait|à cause|parce que|grâce à/i)
  assert.doesNotMatch(written, / [:%»]|« /)
})
