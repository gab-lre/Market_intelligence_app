// Formats d'affichage des métiers (MVP Guichet-Emplois), partagés par la liste et la fiche.
// Aucun calcul de donnée ici : seulement la mise en forme de valeurs déjà calculées dans src/lib/data.

const LOCALE = 'fr-CA'

/** Un nombre entier avec séparateur de milliers : 12 345. */
export function formatInt(value: number | null): string {
  return value === null ? '—' : value.toLocaleString(LOCALE)
}

/** Un grand nombre en millions, 2 décimales au plus : 2538709 → « 2,54 M ». */
export function formatMillions(value: number | null): string {
  return value === null ? '—' : `${(value / 1e6).toLocaleString(LOCALE, { maximumFractionDigits: 2 })} M`
}

/** Un score de 0 à 100, arrondi à l'entier. */
export function formatScore(value: number | null): string {
  return value === null ? '—' : String(Math.round(value))
}

/** Une part de 0 à 1 en pourcentage : 0.0046 → « 0,46 % » ; une part non nulle mais trop petite → « < 1 % ». */
export function formatShare(value: number | null, digits = 1): string {
  if (value === null) return '—'
  const smallest = 10 ** -digits  // la plus petite valeur affichable, en %
  if (value > 0 && value * 100 < smallest / 2) return `< ${smallest.toLocaleString(LOCALE)} %`
  return `${(value * 100).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`
}

/** Un nombre décimal à la française : 0.9168 → « 0,92 ». */
export function formatDecimal(value: number | null, digits = 2): string {
  return value === null ? '—' : value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** Une variation déjà en % avec son signe : 18.2 → « +18 % », −3.4 → « −3 % » ; digits = 1 → « −1,6 % ». */
export function formatChange(value: number | null, digits = 0): string {
  if (value === null) return '—'
  const rounded = Number(value.toFixed(digits))
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${formatDecimal(Math.abs(rounded), digits)} %`
}

/** Couleurs des variations, partagées par toute l'app : le vert de l'app pour une hausse,
 *  un brique doux (moins voyant qu'un rouge vif) pour une baisse. */
export const UP = { text: 'text-[#257b57]', bar: 'bg-[#8CC5A8]' }
export const DOWN = { text: 'text-[#A8584F]', bar: 'bg-[#E2B8B1]' }

/** Couleur du texte d'une variation : vert si hausse, brique si baisse. */
export function changeColor(value: number | null): string {
  if (value === null || Math.round(value) === 0) return 'text-[#707478]'
  return value > 0 ? UP.text : DOWN.text
}

/** Les intitulés arrivent en minuscules ou non selon l'employeur : « census enumerator » → « Census enumerator ». */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Un mois 'AAAA-MM' en libellé court : '2026-10' → « oct. 2026 ». */
export function formatMonth(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return new Date(year, m - 1, 1).toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' })
}

/**
 * Sous 30 offres, une répartition en % n'est pas fiable (1 offre = « 100 % »). Même seuil que
 * pour la Dynamique et la Tension (docs/projet.md). Touche surtout les secteurs, qui ne portent
 * que sur les offres directes : Court clerks (14103) n'en a qu'une sur 12 mois.
 */
export const MIN_POSTINGS_FOR_SHARES = 30

/** Les 4 sous-scores, dans l'ordre d'affichage (liste et fiche). */
export const SCORE_KEYS = [
  { key: 'demand_score', label: 'Demande', sort: 'demande' },
  { key: 'dynamic_score', label: 'Dynamique', sort: 'dynamique' },
  { key: 'tension_score', label: 'Tension', sort: 'tension' },
  { key: 'automation_score', label: 'Automatisabilité', sort: 'automatisabilite' },
] as const

/** L'étiquette du type d'une tâche (« Saisie et enregistrement »), devant son texte. */
export const TASK_LABEL = 'mr-1.5 px-1.5 py-0.5 rounded-md bg-[#F4F6F8] text-[10px] font-bold text-[#707478] whitespace-nowrap'
