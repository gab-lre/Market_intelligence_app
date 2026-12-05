// Tests du rapport « Où sont les opportunités d'automatisation » (V2), sur la vraie édition
// (report-edition.json) et les vraies tâches (oasis-duties.json).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildOpportunitiesReport, checkOpportunityClaims } from './opportunities-report.ts'
import { buildOpportunity } from './opportunity.ts'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf-8'))
const EDITION = read('./report-edition.json')
const { duties } = read('./oasis-duties.json')
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables → espaces simples
const copy = () => structuredClone(EDITION)
const withOccupation = (e, code, change) => {
  Object.assign(e.showcase.occupations.find(o => o.noc21_code === code), change)
  return e
}
const report = buildOpportunitiesReport(EDITION, duties)
const cases = report.families.flatMap(f => f.cases)

test('buildOpportunitiesReport : tout est vrai en décembre 2026 ; une affirmation fausse fait refuser l\'édition', () => {
  assert.deepEqual(checkOpportunityClaims(EDITION), [])
  assert.equal(report.title, 'Où sont les opportunités d\'automatisation')
  const e = copy()
  e.trend.control_change_pct = -1
  assert.throws(() => buildOpportunitiesReport(e, duties), /gap_opposite/)
})

test('L\'essentiel : 4 lignes ; les familles citées regroupent la majorité du top 10', () => {
  assert.equal(report.essentials.length, 4)
  assert.equal(plain(report.essentials[0]),
    '7 des 10 premières opportunités de cette édition (au score général, hors code à vérifier) se trouvent ' +
    'dans 3 familles : ' +
    'Administration et finance spécialisées (3), Professionnels de la finance et des affaires (2) ' +
    'et Soutien administratif et logistique (2).')
  const spread = copy()
  for (const o of spread.showcase.occupations) o.family_code = o.noc21_code  // 1 famille par métier
  assert.ok(checkOpportunityClaims(spread).includes('top10_concentrated'))
})

test('L\'essentiel : les types de tâches les plus fréquents du top 10, puis la part des offres au secteur connu', () => {
  assert.match(plain(report.essentials[1]),
    /« Documents et rapports » \(chez 7 d'entre eux\) et « Rendez-vous et horaires » \(4\)/)
  assert.match(plain(report.essentials[2]), /^Le secteur d'activité n'est connu que pour 23 % des offres/)
  const known = copy()
  for (const o of known.showcase.occupations) o.n_direct_postings = o.n_postings_12m
  assert.ok(checkOpportunityClaims(known).includes('sector_mostly_unknown'))
})

test('Le contexte : le recul et sa limite ; L\'essentiel ne répète pas ses chiffres', () => {
  const context = plain(report.context)
  assert.match(context, /a baissé de 12 %, quand celle de métiers peu automatisables/)
  assert.match(context, /a augmenté de 7 %/)
  // « chaque mois » est vérifié sur le total ; les 2 sources, en comparant le début et la fin de la période
  assert.match(context, /Depuis novembre 2025, elle recule chaque mois\. /)
  assert.match(context, /plus basse de juillet à septembre 2026 que de janvier à mars 2025 dans les 2 sources d'offres/)
  assert.match(context, /n'est pas une preuve d'automatisation/)
  assert.doesNotMatch(report.essentials[3], /%|2 sources/)
  assert.match(plain(report.essentials[3]), /n'est pas une preuve d'automatisation/)
})

test('Les cas : par famille, les 2 métiers classés au meilleur score qui ont une tâche répétitive', () => {
  assert.equal(report.families.length, 8)
  assert.equal(report.families[0].cases[0].code, '21232')  // la famille du meilleur score d'abord
  for (const f of report.families) {
    assert.ok(f.cases.length >= 1 && f.cases.length <= 2, f.label)
    assert.deepEqual(f.cases.map(c => c.score), [...f.cases.map(c => c.score)].sort((a, b) => b - a))
  }
  // 11200 (Human resources professionals) n'a aucune tâche répétitive : 11101 le remplace
  const finance = report.families.find(f => f.label === 'Professionnels de la finance et des affaires')
  assert.deepEqual(finance.cases.map(c => c.code), ['11100', '11101'])
  assert.ok(cases.every(c => c.tasks.length > 0 && c.solution.length > 0))
  const codes = cases.map(c => c.code)  // jamais un métier écarté ni un non classé
  for (const code of ['11201', '14110', '64400']) assert.ok(!codes.includes(code), code)
})

test('Les cas : la même piste que la fiche, et 3 tâches au plus, dont celles qui mènent à la piste', () => {
  const receptionists = cases.find(c => c.code === '14101')
  const o = EDITION.showcase.occupations.find(x => x.noc21_code === '14101')
  const fiche = buildOpportunity({
    ...o, familyLabel: null, nDirect: o.n_direct_postings, n12m: o.n_postings_12m,
    dynamic_change_pct: o.change_pct, duties: duties['14101'], sectors: [],
  })
  assert.equal(receptionists.solution, fiche.solution.text)
  assert.equal(receptionists.tasks.length, 3)
  const pisteTasks = fiche.tasks.filter(t => t.type === fiche.solution.type).map(t => t.text)
  assert.ok(pisteTasks.every(text => receptionists.tasks.some(t => t.text === text)))
  const order = receptionists.tasks.map(t => fiche.tasks.findIndex(f => f.text === t.text))
  assert.deepEqual(order, [...order].sort((a, b) => a - b))  // dans l'ordre d'OaSIS
})

test('Les cas : le « pourquoi » laisse de côté l\'automatisabilité, commune à tous et dite une fois', () => {
  assert.ok(cases.every(c => !/automatiser/.test(c.why)))
  assert.match(plain(report.casesIntro), /Tous ces métiers comptent parmi les plus faciles à automatiser/)
  const low = withOccupation(copy(), '14200', { automation_score: 50 })
  assert.ok(checkOpportunityClaims(low).includes('all_highly_automatable'))
})

test('L\'encadré : 11201, son rang, et une note dont le nombre d\'offres est celui de l\'édition', () => {
  assert.equal(report.excluded.length, 1)
  assert.equal(report.excluded[0].code, '11201')
  assert.match(plain(report.excluded[0].text), /^Professional occupations in business management consulting \(11201\) est 2e au score général/)
  assert.match(report.excluded[0].text, /ses scores ne changent pas/)
  const moved = withOccupation(copy(), '11201', { n_postings_12m: 3000 })
  assert.ok(checkOpportunityClaims(moved).includes('excluded_note_current'))
})

test('Un métier avec une note de lecture porte un astérisque, expliqué en bas de page', () => {
  assert.ok(cases.every(c => !c.name.endsWith('*')))
  assert.ok(!report.footnotes.some(f => f.startsWith('*')))
  const noted = withOccupation(copy(), '32124', { overall_score: 99 })  // passe en tête de sa famille
  const r = buildOpportunitiesReport(noted, duties)
  assert.ok(r.families.flatMap(f => f.cases).some(c => c.name.endsWith('*')))
  assert.ok(r.footnotes.some(f => f.startsWith('*')))
})

test('Ce que ces données ne disent pas : la valeur d\'une piste', () => {
  assert.ok(report.notSaid.some(s => /ni des coûts, ni des outils déjà en place, ni de la faisabilité/.test(s)))
})

test('Le texte écrit par l\'app : ni consigne ni cause, et une espace insécable avant « : » et « % »', () => {
  const written = [report.title, report.subtitle, ...report.essentials, report.context, report.casesIntro,
    ...cases.flatMap(c => [c.name, c.why, c.solution]), ...report.excluded.map(x => x.text),
    ...report.notSaid, ...report.footnotes].join('\n')
  assert.doesNotMatch(written, /recommand|il faut|devrait|à cause|parce que|grâce à/i)
  assert.doesNotMatch(written, / [:%]/)
})
