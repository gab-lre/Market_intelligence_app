// Le rapport « insights » (étape 11d) : les phrases sont rédigées à partir du fichier
// d'édition (src/lib/data/report-edition.json, écrit par pipeline/report.py), et chaque
// affirmation qualitative d'un titre (« 8 familles sur 8 », « la grande majorité »…) a sa
// vérification dans checkClaims. Fonctions pures, testées dans report-text.test.mjs.
// Pas d'import en « @/ » : node --test charge ce fichier tel quel, comme families-text.ts ;
// les imports gardent leur extension .ts (allowImportingTsExtensions dans tsconfig.json).

import { fractionWord, int, pct, signed } from './families-text.ts'
import { OCCUPATION_NOTES } from './notes.ts'

/** Le fichier d'édition (voir le plan : docs/superpowers/plans/2026-12-03-rapport-insights.md). */
export interface Edition {
  edition: { edition_month: string; label: string; first_month: string; last_month: string; n_postings_unique: number }
  trend: {
    yearly: { year: number; automatable_share: number; control_share: number }[]
    automatable_change_pct: number
    control_change_pct: number
    monthly: { month: string; flow: Flow; automatable_share: number; n_postings: number }[]
    since_month: string
    compared_months: number
    declining_months: number
    anomaly_months: string[]
    start_months: string[]
    end_months: string[]
    flows: { flow: Flow; start_share: number; end_share: number }[]
    partner_postings_start: number
    partner_postings_end: number
  }
  showcase: {
    n_occupations: number; n_ranked: number; n_rising: number; n_falling: number
    wage_change_median_pct: number | null
    occupations: { noc21_code: string; name: string; n_postings_12m: number; change_pct: number | null }[]
  }
  families: {
    family_code: string; label: string; n_occupations: number; n_postings_12m: number
    showcase_share: number; change_pct: number | null; n_rising: number; n_falling: number
    top_provinces: { province: string; share: number }[]
    top_titles: string[]
    wage_median: number | null; n_wages: number
  }[]
  dose: { sample: 'all' | 'without_category_1'; n_occupations: number; change_per_10_points: number; t_stat: number }[]
}

export type Flow = 'directes' | 'partenaires' | 'tous'

/** Un métier compte comme « de gros volume » à partir de ce nombre d'offres sur 12 mois. */
export const HIGH_VOLUME = 1000

/** Les affirmations des titres du rapport, une par vérification. */
export type ClaimId = 'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows'
  | 'most_falling' | 'few_rising' | 'lists_match_counts' | 'dose_modest'

/** Seuil de significativité au risque de 5 % (|t| > 1,96). */
const T_SIGNIFICANT = 1.96

/** Les affirmations FAUSSES dans cette édition (un tableau vide : tout est vrai). */
export function checkClaims(e: Edition): ClaimId[] {
  const flow = (name: Flow) => e.trend.flows.find(f => f.flow === name)
  const falls = (name: Flow) => {
    const f = flow(name)
    return f !== undefined && f.end_share < f.start_share
  }
  const dose = (sample: Edition['dose'][number]['sample']) => e.dose.find(d => d.sample === sample)
  const all = dose('all')
  const withoutCat1 = dose('without_category_1')
  const s = e.showcase

  const holds: Record<ClaimId, boolean> = {
    // Insight 1 : la part des automatisables baisse, celle du témoin monte.
    gap_opposite: e.trend.automatable_change_pct < 0 && e.trend.control_change_pct > 0,
    // Titre du rapport et insight 2 : « recule (presque) chaque mois » (au plus une hausse).
    declines_most_months: e.trend.compared_months > 0 && e.trend.declining_months >= e.trend.compared_months - 1,
    // Insight 2 : « dans les 2 sources d'offres » : plus bas qu'au début de 2025 dans les 2 flux.
    lower_in_both_flows: falls('directes') && falls('partenaires'),
    // Insight 3 : toutes les familles reculent, et au moins 3 métiers classés sur 4.
    most_falling: e.families.length > 0
      && e.families.every(f => f.change_pct !== null && f.change_pct < 0)
      && s.n_falling >= 0.75 * s.n_ranked,
    // Insight 4 : « quelques métiers résistent » : au moins 1, au plus le quart.
    few_rising: s.n_rising >= 1 && s.n_rising <= s.n_ranked / 4,
    // Insights 3 et 4 : les métiers en hausse ou en baisse de la vitrine sont ceux que comptent
    // n_rising et n_falling (les classés). Un métier non classé avec une évolution les ferait diverger.
    lists_match_counts:
      s.occupations.filter(o => o.change_pct !== null && o.change_pct > 0).length === s.n_rising
      && s.occupations.filter(o => o.change_pct !== null && o.change_pct < 0).length === s.n_falling,
    // Insight 5 : « réel mais modeste » : significatif sur tous les métiers notés, plus hors catégorie 1.
    dose_modest: all !== undefined && withoutCat1 !== undefined
      && all.t_stat <= -T_SIGNIFICANT && Math.abs(withoutCat1.t_stat) < T_SIGNIFICANT,
  }
  return (Object.keys(holds) as ClaimId[]).filter(id => !holds[id])
}

// --- Le texte ---------------------------------------------------------------------------------

/** Ce que la page affiche : tout est déjà rédigé et formaté. */
export interface InsightsReport {
  title: string
  subtitle: string
  /** 5 lignes, un chiffre chacune. */
  essentials: string[]
  insights: { title: string; keyFigure: string; concretely: string; limit: string; chart: 'yearly' | 'monthly' | null }[]
  /** Une ligne par famille, déjà formatée ; wage = « — » sous 30 salaires. */
  reperes: { label: string; postings: string; change: string; provinces: string; titles: string; wage: string }[]
  /** Le sous-titre de la carte des repères. */
  reperesIntro: string
  wageNote: string
  notSaid: string[]
  footnotes: string[]
  chartData: {
    yearly: Edition['trend']['yearly']
    /** La part de chaque groupe divisée par celle de la 1re année × 100 (arrondie). */
    yearlyIndex: { year: number; automatable: number; control: number }[]
    monthly: { month: string; share: number; isAnomaly: boolean }[]
  }
}

/** Les intitulés dont la fréquence a une explication connue (docs/projet.md, « Cas notés »).
 *  Clé en minuscules : la recherche ne tient pas compte des majuscules. */
export const TITLE_NOTES: Record<string, string> = {
  'testing, adjusting and balancing (tab) technician for heating, ventilating and air conditioning (hvac)':
    'Testing, adjusting and balancing (TAB) technician : 59 % des offres de Business management ' +
    'consulting (11201) sur 12 mois, publiées chaque mois par des sites partenaires. Un métier ' +
    'technique du bâtiment, très probablement mal classé par la source.',
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre']

/** « 2026-10 » → « octobre 2026 ». */
export function monthLabel(month: string): string {
  const [year, m] = month.split('-')
  return `${MONTHS[Number(m) - 1]} ${year}`
}

/** Le mois qui précède de n mois : (« 2026-10 », 2) → « 2026-08 ». */
function monthsBefore(month: string, n: number): string {
  const [year, m] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) - n
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** (« 2026-07 », « 2026-08 », « 2026-09 ») → « de juillet à septembre 2026 ». */
function period(months: string[]): string {
  const [first, last] = [monthLabel(months[0]), monthLabel(months[months.length - 1])]
  const sameYear = months[0].slice(0, 4) === months[months.length - 1].slice(0, 4)
  return `de ${sameYear ? first.split(' ')[0] : first} à ${last}`
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Un intitulé de poste tel que la source l'écrit (souvent en minuscules) → affichable :
 *  majuscule initiale, et les sigles entre parenthèses en majuscules (« (hvac) » → « (HVAC) »). */
export function displayTitle(title: string): string {
  return capitalize(title).replace(/\(([a-z]{2,4})\)/g, (_, sigle: string) => `(${sigle.toUpperCase()})`)
}

/** « 2025-11 » → « fin 2025 », « 2026-02 » → « début 2026 », sinon « juin 2026 ». */
function roughly(month: string): string {
  const m = Number(month.slice(5))
  if (m >= 10) return `fin ${month.slice(0, 4)}`
  if (m <= 3) return `début ${month.slice(0, 4)}`
  return monthLabel(month)
}

/** La définition des 2 groupes comparés (insight 1) : une règle, pas un résultat (docs/projet.md, étape 5). */
const AUTOMATABLE_GROUP = 'les métiers de bureau classés dans le quart le plus automatisable de tous les métiers'
const CONTROL_GROUP = 'des métiers peu automatisables (la moitié la moins automatisable), de mêmes niveaux ' +
  'de formation et d’expérience'
const share100 = (share: number) => int(Math.round(share * 100))

/** Le rapport complet. Lève une erreur si une affirmation n'est plus vraie dans cette édition. */
export function buildReport(e: Edition): InsightsReport {
  const failing = checkClaims(e)
  if (failing.length > 0) throw new Error(`Affirmations fausses dans l'édition : ${failing.join(', ')}`)

  const t = e.trend
  const s = e.showcase
  const first = t.yearly[0]
  const last = t.yearly[t.yearly.length - 1]
  const flow = (name: Flow) => t.flows.find(f => f.flow === name)!
  const all = e.dose.find(d => d.sample === 'all')!
  const withoutCat1 = e.dose.find(d => d.sample === 'without_category_1')!

  // Les cas documentés (notes.ts) portent un astérisque partout où leur nom apparaît.
  let starred = false
  const name = (o: { noc21_code: string; name: string }) => {
    if (!(o.noc21_code in OCCUPATION_NOTES)) return o.name
    starred = true
    return `${o.name}*`
  }

  // 1. Le recul est réel, et le groupe de comparaison ne le suit pas
  const oneIn = (share: number) => Math.round(1 / share)
  const insight1 = {
    title: 'La part des métiers de bureau automatisables recule, celle des métiers de comparaison monte',
    keyFigure: `${signed(t.automatable_change_pct)} contre ${signed(t.control_change_pct)}`,
    concretely: `Les métiers de bureau automatisables sont ${AUTOMATABLE_GROUP} ; les métiers de comparaison, ` +
      `${CONTROL_GROUP}. En ${first.year}, environ 1 offre sur ${oneIn(first.automatable_share)} visait un ` +
      `métier de bureau automatisable ; en ${last.year}, 1 sur ${oneIn(last.automatable_share)}. Sur la même ` +
      `période, la part des métiers de comparaison est passée de ` +
      `${pct(first.control_share)} à ${pct(last.control_share)} des offres (de janvier à ` +
      `${MONTHS[Number(e.edition.last_month.slice(5)) - 1]} de chaque année).`,
    limit: "Une association, pas une preuve : aucune période d'avant ChatGPT ne permet de comparer.",
    chart: 'yearly' as const,
  }

  // 2. Depuis fin 2025, la part recule chaque mois, et dans les 2 sources d'offres
  const total = t.monthly.filter(m => m.flow === 'tous')
  const kept = total.filter(m => m.month >= t.since_month && !t.anomaly_months.includes(m.month))
  const from = kept[0]
  const to = kept[kept.length - 1]
  const every = t.declining_months === t.compared_months ? 'chaque mois' : 'presque chaque mois'
  const direct = flow('directes')
  const partner = flow('partenaires')
  // Combien de fois plus ces métiers pèsent chez les partenaires qu'en offres directes (fin de période)
  const weight = Math.round(10 * partner.end_share / direct.end_share) / 10
  const insight2 = {
    title: `La part recule ${every}, dans les 2 sources d'offres`,
    keyFigure: `${pct(from.automatable_share)} → ${pct(to.automatable_share)}`,
    concretely: `Depuis ${monthLabel(t.since_month)}, la part de ces métiers dans les offres recule ${every} ` +
      `(${t.declining_months} baisses en ${t.compared_months} mois), et la baisse se voit dans chacune des 2 ` +
      `sources d'offres. Offres publiées directement par les employeurs : ${pct(direct.start_share)} ` +
      `${period(t.start_months)}, ${pct(direct.end_share)} ${period(t.end_months)}. Offres des sites ` +
      `partenaires : ${pct(partner.start_share)}, puis ${pct(partner.end_share)}.`,
    limit: `Une partie de la baisse du total est mécanique : les sites partenaires, où ces métiers pèsent ` +
      `${weight.toLocaleString('fr-CA')} fois plus, sont passés de ${pct(t.partner_postings_start, 0)} à ${pct(t.partner_postings_end, 0)} des ` +
      `offres. ${capitalize(t.anomaly_months.map(monthLabel).join(', '))} est écarté : un lot inhabituel d'offres d'un ` +
      `même site partenaire.`,
    chart: 'monthly' as const,
  }

  // 3. Il est large
  const changes = e.families.map(f => f.change_pct as number)
  const biggest = [...e.families].sort((a, b) => b.n_postings_12m - a.n_postings_12m)[0]
  const fraction = fractionWord(biggest.showcase_share)
  const window = `${monthLabel(monthsBefore(e.edition.last_month, 2)).split(' ')[0]} à ${monthLabel(e.edition.last_month)}`
  const insight3 = {
    title: 'Le recul touche la grande majorité des métiers suivis',
    keyFigure: `${e.families.length} familles sur ${e.families.length}`,
    concretely: `Sur un an, les ${e.families.length} familles de métiers suivies pèsent toutes moins dans les ` +
      `offres (de ${signed(Math.max(...changes))} à ${signed(Math.min(...changes))}), et ${s.n_falling} des ` +
      `${s.n_ranked} métiers classés reculent. ${biggest.label}, la plus grosse famille` +
      `${fraction ? ` (${fraction} des offres des ${s.n_occupations} métiers suivis)` : ''}, recule de ` +
      `${int(Math.abs(Math.round(biggest.change_pct as number)))} %.`,
    limit: `« Sur un an » : les 3 derniers mois (${window}) comparés aux mêmes mois un an plus tôt. ` +
      'Un pic ponctuel, un an plus tôt, peut gonfler une baisse.',
    chart: null,
  }

  // 4. Quelques métiers résistent
  const risers = s.occupations.filter(o => o.change_pct !== null && o.change_pct > 0)
  const big = risers.filter(o => o.n_postings_12m >= HIGH_VOLUME)
  const small = risers.filter(o => o.n_postings_12m < HIGH_VOLUME)
  const describe = (o: Edition['showcase']['occupations'][number]) =>
    `${name(o)} (${signed(o.change_pct as number)}, ${int(o.n_postings_12m)} offres en 12 mois)`
  const bigSentence = big.length === 0 ? 'Aucun métier de gros volume n’est en hausse.'
    : big.length === 1
      ? `${name(big[0])} est le seul métier de gros volume en hausse (${signed(big[0].change_pct as number)}, ` +
        `${int(big[0].n_postings_12m)} offres en 12 mois).`
      : `${big.length} métiers de gros volume sont en hausse : ${big.map(describe).join(', ')}.`
  const smallSizes = small.map(o => o.n_postings_12m)
  const smallSentence = small.length === 0 ? '' : ` Les ${small.length} autres hausses portent sur de ` +
    `petits volumes (de ${int(Math.min(...smallSizes))} à ${int(Math.max(...smallSizes))} offres en 12 mois), ` +
    `dont ${small.slice(0, 3).map(name).join(', ')}.`
  const insight4 = {
    title: 'Quelques métiers résistent',
    keyFigure: `${s.n_rising} sur ${s.n_ranked}`,
    concretely: bigSentence + smallSentence,
    limit: `Un métier compte comme « de gros volume » à partir de ${int(HIGH_VOLUME)} offres en 12 mois. ` +
      'En dessous, quelques dizaines d’offres suffisent à faire varier fortement le pourcentage.',
    chart: null,
  }

  // 5. Le lien avec l'automatisabilité est modeste
  const insight5 = {
    title: "Le lien avec l'automatisabilité est réel, mais modeste",
    keyFigure: `${decimal(all.change_per_10_points)} % par 10 points`,
    concretely: `Parmi les ${int(all.n_occupations)} métiers notés, plus un métier est automatisable, plus ` +
      `sa part a reculé sur un an : 10 points de plus sur l'échelle d'automatisabilité (de 0 à 100) vont de ` +
      `pair avec une évolution de sa part plus faible de ${decimal(all.change_per_10_points).slice(1)} %. ` +
      'Hors des métiers de la ' +
      `finance, des affaires et de l'administration, l'écart tombe à ${decimal(withoutCat1.change_per_10_points)} % ` +
      'et devient trop faible pour être distingué du hasard.',
    limit: 'Le lien tient donc surtout aux métiers de bureau : il peut refléter l’automatisation, mais aussi ' +
      'un ralentissement propre à ces secteurs.',
    chart: null,
  }

  const insights = [insight1, insight2, insight3, insight4, insight5]

  // L'essentiel : une ligne par insight, un chiffre chacune
  const leader = big.length === 1 ? ` ; ${name(big[0])} (${signed(big[0].change_pct as number)}) est le seul de gros volume` : ''
  const essentials = [
    `En ${last.year}, environ 1 offre sur ${oneIn(last.automatable_share)} vise un métier de bureau parmi les ` +
      `plus automatisables, contre 1 sur ${oneIn(first.automatable_share)} en ${first.year} : leur part a ` +
      `baissé de ${int(Math.abs(Math.round(t.automatable_change_pct)))} %, quand celle des métiers de ` +
      `comparaison, peu automatisables, a augmenté de ${int(Math.round(t.control_change_pct))} %.`,
    `Depuis ${monthLabel(t.since_month)}, leur part recule ${every} : de ${pct(from.automatable_share)} à ` +
      `${pct(to.automatable_share)} des offres en ${monthLabel(to.month)}, et la baisse se voit dans les 2 ` +
      'sources d’offres.',
    `Les ${e.families.length} familles de métiers suivies reculent toutes sur un an (de ` +
      `${signed(Math.max(...changes))} à ${signed(Math.min(...changes))}), comme ${s.n_falling} des ` +
      `${s.n_ranked} métiers classés.`,
    `${s.n_rising} métiers sur ${s.n_ranked} progressent${leader}.`,
    `Le lien entre automatisabilité et recul est réel mais modeste (${decimal(all.change_per_10_points)} % ` +
      'par 10 points) : il tient surtout aux métiers de la finance, des affaires et de l’administration.',
  ]

  // Les repères par famille
  let crossed = false
  const reperes = e.families.map(f => ({
    label: f.label,
    postings: int(f.n_postings_12m),
    change: f.change_pct === null ? '—' : signed(f.change_pct),
    provinces: f.top_provinces.map(p => `${p.province} ${share100(p.share)} %`).join(', '),
    titles: f.top_titles.map(title => {
      if (!(title.toLowerCase() in TITLE_NOTES)) return displayTitle(title)
      crossed = true
      return `${displayTitle(title)}†`
    }).join(' · '),
    wage: f.wage_median === null ? '—' : `${f.wage_median.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $/h`,
  }))
  const notedTitles = e.families.flatMap(f => f.top_titles).map(title => title.toLowerCase())
    .filter(title => title in TITLE_NOTES)

  const wageNote = s.wage_change_median_pct === null ? 'Salaires : pas assez de données pour mesurer leur évolution.'
    : `Salaires : dans les ${s.n_occupations} métiers suivis, la variation médiane du salaire horaire affiché ` +
      `sur un an est de ${decimal(s.wage_change_median_pct)} %. Elle ` +
      'inclut l’inflation, qu’on ne peut pas retirer sans autre source : elle ne signale ni une pénurie, ni ' +
      'une hausse réelle du pouvoir d’achat.'

  const notSaid = [
    'La cause : aucune période d’avant ChatGPT ne permet de comparer. Le rapport décrit une association, pas une cause.',
    'Le nombre de candidats : les offres mesurent la demande des employeurs, pas la rareté des profils ni une pénurie.',
    'La hausse réelle des salaires : les salaires affichés incluent l’inflation.',
    'Qui recrute : les données ne donnent ni le nom ni la taille des employeurs.',
    'L’effet des règles sur les travailleurs étrangers temporaires, modifiées en 2024, qui peut peser sur certains métiers.',
  ]

  const footnotes = [
    ...(starred ? ['* Chiffre à nuancer, expliqué sur la fiche du métier.'] : []),
    ...(crossed ? [...new Set(notedTitles)].map(title => `† ${TITLE_NOTES[title]}`) : []),
    'Les métiers de bureau automatisables et les métiers de comparaison sont définis dans l’insight 1 ; ' +
      'les métiers suivis et les métiers notés, sur la page Méthode.',
  ]

  // En français, « % » ne se sépare pas de son nombre : une espace insécable (U+00A0) partout.
  const keep = (text: string) => text.replace(/ %/g, '\u00a0%')
  return {
    title: `La part des offres de bureau automatisables recule depuis ${roughly(t.since_month)}`,
    subtitle: `Édition de ${e.edition.label.toLowerCase()} · offres du Guichet-Emplois, de ` +
      `${monthLabel(e.edition.first_month)} à ${monthLabel(e.edition.last_month)} · ` +
      `${int(e.edition.n_postings_unique)} offres uniques`,
    essentials: essentials.map(keep),
    insights: insights.map(i => ({ ...i, keyFigure: keep(i.keyFigure), concretely: keep(i.concretely), limit: keep(i.limit) })),
    reperes: reperes.map(r => ({ ...r, change: keep(r.change), provinces: keep(r.provinces) })),
    reperesIntro: `Offres uniques des 12 derniers mois des ${s.n_occupations} métiers suivis : où elles se ` +
      'trouvent, sous quel intitulé et à quel salaire affiché.',
    wageNote: keep(wageNote),
    notSaid,
    footnotes: footnotes.map(keep),
    chartData: {
      yearly: t.yearly,
      yearlyIndex: t.yearly.map(y => ({
        year: y.year,
        automatable: Math.round(100 * y.automatable_share / first.automatable_share),
        control: Math.round(100 * y.control_share / first.control_share),
      })),
      monthly: total.map(m => ({ month: m.month, share: m.automatable_share, isAnomaly: t.anomaly_months.includes(m.month) })),
    },
  }
}

/** Un nombre à 1 décimale, signé : −1,6 ou +3,3. */
function decimal(value: number): string {
  const text = Math.abs(value).toLocaleString('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return `${value < 0 ? '−' : '+'}${text}`
}
