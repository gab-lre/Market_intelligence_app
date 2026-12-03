// Le gabarit des phrases des familles de tâches (étape 11b), validé par Gabriel.
// Fonctions pures, testées dans families-text.test.mjs. Les phrases DÉCRIVENT des faits
// mesurés ; elles n'en donnent jamais la cause (pas de « à cause de l'IA »).

const LOCALE = 'fr-CA'

/** Un métier dont la part monte sur un an. */
export interface Riser { name: string; change_pct: number }

/** Ce dont le gabarit a besoin pour une famille. */
export interface FamilyFacts {
  family_code: string
  n_occupations: number
  n_postings_12m: number
  demand_share: number | null
  dynamic_change_pct: number | null
  n_falling: number
  activities: (string | null)[]
  /** Les métiers en hausse, du plus fort au plus faible. */
  risers: Riser[]
  /** Part de la famille dans les offres de la vitrine (0 à 1). */
  showcase_share: number
}

export const int = (n: number) => n.toLocaleString(LOCALE)
export const pct = (share: number, digits = 1) =>
  `${(share * 100).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`
export const signed = (value: number) => `${value > 0 ? '+' : '−'}${int(Math.abs(Math.round(value)))} %`
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** « le quart », « le tiers »… si la part est à moins de 2 points d'une fraction simple, et au moins 20 %. */
export function fractionWord(share: number): string | null {
  const fractions: [number, string][] = [[1 / 5, 'le cinquième'], [1 / 4, 'le quart'], [1 / 3, 'le tiers'], [1 / 2, 'la moitié']]
  if (share < 0.2) return null
  const [, word] = fractions.reduce((best, f) => (Math.abs(f[0] - share) < Math.abs(best[0] - share) ? f : best))
  const close = fractions.some(([value, w]) => w === word && Math.abs(value - share) <= 0.02)
  return close ? word : `environ ${word}`
}

/** Retire l'article d'un libellé d'activité : « la consignation d'information » → « consignation d'information ». */
export function withoutArticle(label: string): string {
  return label.replace(/^(la |le |les |l['’])/, '')
}

/** Les 3 phrases d'une famille. */
export function describeFamily(f: FamilyFacts): string[] {
  // 1. Le poids de la famille
  const fraction = fractionWord(f.showcase_share)
  const canada = f.demand_share === null ? '' : `${pct(f.demand_share)} des offres du Canada`
  const size = `${plural(f.n_occupations, 'métier')}, ${int(f.n_postings_12m)} offres en 12 mois`
  const first = fraction
    ? `${size} : ${fraction} de la vitrine${canada ? ` (${canada})` : ''}.`
    : `${size}${canada ? ` (${canada})` : ''}.`

  // 2. L'évolution de sa part sur un an, et les métiers à contre-courant
  let second: string
  if (f.dynamic_change_pct === null) {
    second = "Trop peu d'offres récentes pour mesurer l'évolution de sa part."
  } else {
    const change = Math.round(f.dynamic_change_pct)
    const trend = change === 0
      ? 'En un an, la famille pèse autant dans les offres.'
      : `En un an, la famille pèse ${int(Math.abs(change))} % ${change < 0 ? 'de moins' : 'de plus'} dans les offres.`
    const falling = `${f.n_falling} ${f.n_falling > 1 ? 'métiers' : 'métier'} sur ${f.n_occupations} ${f.n_falling > 1 ? 'reculent' : 'recule'}`
    const r = f.risers
    const rising = r.length === 0 ? ', aucun ne progresse.'
      : r.length === 1 ? ` ; seul ${r[0].name} progresse (${signed(r[0].change_pct)}).`
      : r.length === 2 ? ` ; 2 progressent : ${r[0].name} (${signed(r[0].change_pct)}) et ${r[1].name} (${signed(r[1].change_pct)}).`
      : ` ; ${r.length} progressent.`
    second = `${trend} ${falling}${rising}`
  }

  // 3. Les tâches typiques (aucune pour « autres », qui est hétérogène)
  const acts = f.activities.filter((a): a is string => a !== null).map(withoutArticle)
  const third = f.family_code === 'autres' || acts.length === 0
    ? 'Métiers de catégories différentes de la CNP : pas de tâches communes à décrire.'
    : `Tâches typiques selon OaSIS : ${acts.join(', ')}.`

  return [first, second, third]
}
