// Tests du rapport « insights » (npm test, sans bibliothèque) : les affirmations du texte
// sont vérifiées contre le fichier d'édition commité (pipeline/report.py).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildReport, checkClaims } from './report-text.ts'

const edition = JSON.parse(readFileSync(new URL('./report-edition.json', import.meta.url), 'utf-8'))
const copy = () => structuredClone(edition)
const flow = (e, name) => e.trend.flows.find(f => f.flow === name)
const dose = (e, sample) => e.dose.find(d => d.sample === sample)
const plain = text => text.replace(/\s/g, ' ')  // espaces insécables de fr-CA → espaces simples
const report = buildReport(edition)

test("checkClaims : toutes les affirmations sont vraies dans l'édition commitée", () => {
  assert.deepEqual(checkClaims(edition), [])
})

test('checkClaims : le témoin qui baisse fait tomber gap_opposite', () => {
  const e = copy(); e.trend.control_change_pct = -1
  assert.deepEqual(checkClaims(e), ['gap_opposite'])
})

test('checkClaims : 2 hausses sur 10 mois font tomber declines_most_months', () => {
  const e = copy(); e.trend.declining_months = e.trend.compared_months - 2
  assert.deepEqual(checkClaims(e), ['declines_most_months'])
})

test('checkClaims : les offres directes en hausse font tomber lower_in_both_flows', () => {
  const e = copy(); flow(e, 'directes').end_share = flow(e, 'directes').start_share + 0.01
  assert.deepEqual(checkClaims(e), ['lower_in_both_flows'])
})

test('checkClaims : une famille en hausse fait tomber most_falling', () => {
  const e = copy(); e.families[0].change_pct = 3
  assert.deepEqual(checkClaims(e), ['most_falling'])
})

test('checkClaims : moins de 3 métiers sur 4 en baisse font tomber most_falling', () => {
  // (la liste des baisses ne correspond plus au compte : lists_match_counts tombe aussi)
  const e = copy(); e.showcase.n_falling = Math.floor(0.75 * e.showcase.n_ranked) - 1
  assert.ok(checkClaims(e).includes('most_falling'))
})

test('checkClaims : aucun métier, ou plus du quart, en hausse font tomber few_rising', () => {
  const none = copy(); none.showcase.n_rising = 0
  assert.ok(checkClaims(none).includes('few_rising'))
  const many = copy(); many.showcase.n_rising = Math.floor(many.showcase.n_ranked / 4) + 1
  assert.ok(checkClaims(many).includes('few_rising'))
})

test('checkClaims : un effet significatif hors catégorie 1 fait tomber dose_modest', () => {
  const e = copy(); dose(e, 'without_category_1').t_stat = -2.5
  assert.deepEqual(checkClaims(e), ['dose_modest'])
  const weak = copy(); dose(weak, 'all').t_stat = -1.5
  assert.deepEqual(checkClaims(weak), ['dose_modest'])
})

// --- Le texte (buildReport) -----------------------------------------------------------------

const allText = r => [r.title, r.subtitle, ...r.essentials,
  ...r.insights.flatMap(i => [i.title, i.keyFigure, i.concretely, i.limit]), r.wageNote].join(' ')

test("buildReport : aucune consigne ni cause hors de « Ce que ces données ne disent pas »", () => {
  assert.doesNotMatch(allText(report), /recommand|devr(ie)?z|il faut|faites|à cause|caus[ée]/i)
})

test('buildReport : 5 lignes essentielles et 5 insights, chacun avec un chiffre et une limite', () => {
  assert.equal(report.essentials.length, 5)
  assert.equal(report.insights.length, 5)
  for (const i of report.insights) {
    assert.ok(i.title && i.keyFigure && i.concretely && i.limit, i.title)
    assert.match(i.keyFigure, /\d/)
  }
  report.essentials.forEach(line => assert.match(line, /\d/))
})

test('buildReport : le titre, la date et la période viennent de l’édition', () => {
  assert.equal(report.title, 'La part des offres de bureau automatisables recule depuis fin 2025')
  assert.equal(plain(report.subtitle),
    'Édition de décembre 2026 · offres du Guichet-Emplois, de janvier 2023 à octobre 2026 · 2 538 709 offres uniques')
})

test("buildReport : l'insight 1 dit « 1 offre sur 6 » puis « 1 sur 7 »", () => {
  assert.match(plain(report.insights[0].concretely), /1 offre sur 6 .* 1 sur 7/)
  assert.equal(plain(report.insights[0].keyFigure), '−12 % contre +7 %')
})

test("buildReport : l'insight 2 dit « chaque mois » si toutes les comparaisons baissent, sinon « presque »", () => {
  assert.match(report.essentials[1], /recule chaque mois/)
  const e = copy(); e.trend.declining_months = e.trend.compared_months - 1
  assert.match(buildReport(e).essentials[1], /recule presque chaque mois/)
})

test("buildReport : l'insight 4 nomme le seul métier de gros volume en hausse", () => {
  assert.match(plain(report.insights[3].concretely), /^Software developers and programmers est le seul métier de gros volume en hausse \(\+18 %, 2 000 offres en 12 mois\)/)
  const e = copy(); e.showcase.occupations.find(o => o.noc21_code === '72024').n_postings_12m = 1500
  assert.match(plain(buildReport(e).insights[3].concretely), /^2 métiers de gros volume sont en hausse : /)
})

test('buildReport : un cas documenté porte un astérisque partout où il apparaît', () => {
  // Financial advisors (11102, cas documenté) devient une hausse de gros volume
  const e = copy(); const fa = e.showcase.occupations.find(o => o.noc21_code === '11102')
  fa.change_pct = 5; fa.n_postings_12m = 5000
  e.showcase.n_rising += 1; e.showcase.n_falling -= 1
  const r = buildReport(e)
  const text = allText(r)
  const all = text.split('Financial advisors').length - 1
  const starred = text.split('Financial advisors*').length - 1
  assert.ok(all > 0 && all === starred)
  assert.ok(r.footnotes.some(f => f.startsWith('* ')))
})

test('buildReport : sans cas documenté cité, pas de note « * »', () => {
  assert.ok(!report.footnotes.some(f => f.startsWith('* ')))
})

test('buildReport : un intitulé documenté porte une croix et sa note', () => {
  const finance = report.reperes.find(r => r.label === 'Professionnels de la finance et des affaires')
  assert.equal(finance.titles, 'Testing, adjusting and balancing (TAB) technician for heating, ventilating ' +
    'and air conditioning (HVAC)† · Accountant · Financial analyst')
  assert.ok(report.footnotes.some(f => f.startsWith('† ')))
})

test('buildReport : les repères, formatés, et un salaire null affiché « — »', () => {
  assert.equal(report.reperes.length, 8)
  const first = report.reperes[0]
  assert.equal(plain(first.postings), '15 743')
  assert.equal(plain(first.change), '−22 %')
  assert.equal(plain(first.provinces), 'Ontario 30 %, Québec 24 %, British Columbia 18 %')
  assert.equal(first.titles, 'Receptionist · Dental receptionist · Medical office assistant')
  assert.equal(plain(first.wage), '22,87 $/h')
  const e = copy(); e.families[0].wage_median = null
  assert.equal(buildReport(e).reperes[0].wage, '—')
})

test('buildReport : refuse une édition dont une affirmation est fausse', () => {
  const e = copy(); e.trend.control_change_pct = -1
  assert.throws(() => buildReport(e), /gap_opposite/)
})

test('buildReport : les données des graphiques, avec le mois anormal signalé', () => {
  assert.equal(report.chartData.yearly.length, 4)
  const last = report.chartData.monthly.at(-1)
  assert.deepEqual([last.month, last.isAnomaly], ['2026-10', true])
  assert.ok(report.chartData.monthly.slice(0, -1).every(m => !m.isAnomaly))
})

test('buildReport : la variation des salaires porte un seul signe', () => {
  assert.match(plain(report.wageNote), / est de \+3,3 %\./)
})

test('buildReport : le mois écarté commence sa phrase par une majuscule', () => {
  assert.match(report.insights[1].limit, /\. Octobre 2026 est écarté/)
})

test("buildReport : les périodes de début et de fin viennent de l'édition", () => {
  const text = plain(report.insights[1].concretely)
  assert.match(text, /Offres publiées directement par les employeurs : 12,0 % de janvier à mars 2025, 8,1 % de juillet à septembre 2026\. Offres des sites partenaires : 20,2 %, puis 16,4 %\./)
})

test("buildReport : l'effet de dose se lit en mots simples", () => {
  assert.match(plain(report.insights[4].concretely), /une évolution de sa part plus faible de 1,6 %/)
})

test('buildReport : la part des 2 groupes en base 100 pour le graphique annuel', () => {
  const index = report.chartData.yearlyIndex
  assert.deepEqual(index[0], { year: 2023, automatable: 100, control: 100 })
  assert.deepEqual(index.at(-1), { year: 2026, automatable: 88, control: 107 })
})

test('buildReport : « % » ne part jamais seul à la ligne (espace insécable)', () => {
  const texts = [...report.essentials, ...report.insights.flatMap(i => [i.keyFigure, i.concretely, i.limit]),
    ...report.reperes.flatMap(r => [r.change, r.provinces]), report.wageNote]
  for (const text of texts) assert.doesNotMatch(text, / %/, text)
})

// --- Corrections de la revue finale -------------------------------------------------------------

test('checkClaims : les listes de hausses et de baisses ont la taille de leurs comptes', () => {
  const e = copy(); e.showcase.occupations.find(o => o.change_pct === null).change_pct = 5
  assert.deepEqual(checkClaims(e), ['lists_match_counts'])
})

test("buildReport : le poids relatif des sites partenaires vient de l'édition", () => {
  assert.match(plain(report.insights[1].limit), /où ces métiers pèsent 2 fois plus/)
  const e = copy(); flow(e, 'directes').end_share = flow(e, 'partenaires').end_share / 3
  assert.match(plain(buildReport(e).insights[1].limit), /où ces métiers pèsent 3 fois plus/)
})

test('buildReport : le nombre de métiers suivis des repères vient de l’édition', () => {
  assert.match(report.reperesIntro, /des 50 métiers suivis/)
  const e = copy(); e.showcase.n_occupations = 40
  assert.match(buildReport(e).reperesIntro, /des 40 métiers suivis/)
})

test("buildReport : le titre de l'insight 1 nomme le groupe de comparaison", () => {
  assert.equal(report.insights[0].title,
    'La part des métiers de bureau automatisables recule, celle des métiers de comparaison monte')
})

// --- Avis de Gabriel sur le rapport -------------------------------------------------------------

test('buildReport : le titre du rapport situe le recul dans le temps, sans parler de volume', () => {
  const e = copy(); e.trend.since_month = '2026-06'
  assert.equal(buildReport(e).title, 'La part des offres de bureau automatisables recule depuis juin 2026')
  e.trend.since_month = '2026-02'
  assert.equal(buildReport(e).title, 'La part des offres de bureau automatisables recule depuis début 2026')
})

test("buildReport : aucun « s'accélère », l'insight 2 dit ce qui est vérifié", () => {
  assert.doesNotMatch(allText(report), /accél/i)
  assert.equal(report.insights[1].title, "La part recule chaque mois, dans les 2 sources d'offres")
  const e = copy(); e.trend.declining_months = e.trend.compared_months - 1
  assert.equal(buildReport(e).insights[1].title, "La part recule presque chaque mois, dans les 2 sources d'offres")
})

test("buildReport : l'insight 2 ne répète pas l'insight 1", () => {
  const text = plain(report.insights[1].concretely)
  assert.doesNotMatch(text, /D'une année à l'autre|Sur 100 offres/)
})

test('buildReport : moins de chiffres dans les insights 3 et 4', () => {
  assert.doesNotMatch(report.insights[2].concretely, /Les plus fortes baisses/)
  assert.match(plain(report.insights[3].concretely), /dont Other financial officers, Supervisors, motor transport and other ground transit operators, Water and waste treatment plant operators\.$/)
})

test('buildReport : les 2 groupes comparés sont définis dans le rapport', () => {
  assert.match(report.essentials[0], /métiers de comparaison, peu automatisables,/)
  assert.match(report.insights[0].concretely, /quart le plus automatisable.*moitié la moins automatisable/)
  assert.equal(report.footnotes.at(-1), 'Les métiers de bureau automatisables et les métiers de comparaison ' +
    'sont définis dans l’insight 1 ; les métiers suivis et les métiers notés, sur la page Méthode.')
})

test('buildReport : « % » insécable aussi dans les notes', () => {
  for (const f of report.footnotes) assert.doesNotMatch(f, / %/, f)
})

test("buildReport : le titre de l'insight 3 dit « la grande majorité », pas « presque tous »", () => {
  assert.equal(report.insights[2].title, 'Le recul touche la grande majorité des métiers suivis')
})
