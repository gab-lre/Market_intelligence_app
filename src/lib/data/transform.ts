// Fonctions pures de la couche Supabase : pas de réseau, pas d'import (sauf des types, effacés).
// Testées par `node --test` dans transform.test.mjs, sans aucune bibliothèque.

import type {
  BreakdownItem, GroupComparison, GroupShareYearly, LoadRun, Mover, OccupationFamilyRow, TopOpportunity,
  OccupationInfo, OccupationScores, OccupationSummary, ScoreRobustness, TaskFamily, TaskFamilyRow,
} from './types-occupations'

/**
 * Construit l'adresse d'une requête à l'API REST de Supabase (PostgREST).
 * Exemple : table 'mi_occupations', select 'noc21_code,noc21_name', filtre { teer: 'eq.1' }
 * équivaut à SELECT noc21_code, noc21_name FROM mi_occupations WHERE teer = 1.
 */
export function buildRestUrl(
  baseUrl: string, table: string, select: string, filters: Record<string, string> = {},
): string {
  const params = new URLSearchParams({ select, ...filters })
  // On ne garde que l'origine (https://xxx.supabase.co) : l'URL copiée depuis Supabase
  // se termine parfois déjà par /rest/v1/.
  return `${new URL(baseUrl).origin}/rest/v1/${table}?${params.toString()}`
}

/** Un code CNP valide : uniquement des chiffres (2 à 5). Bloque toute valeur inattendue dans l'URL. */
export function isValidNocCode(code: string): boolean {
  return /^\d{2,5}$/.test(code)
}

/** Ligne de mi_occupation_scores avec son métier imbriqué (jointure faite par PostgREST). */
export type ScoreRowWithOccupation = OccupationScores & { mi_occupations: OccupationInfo }

/** Aplatit une ligne jointe en ligne de liste, et calcule la Dynamique en %. */
export function toOccupationSummary(row: ScoreRowWithOccupation): OccupationSummary {
  const { mi_occupations: info, ...scores } = row
  return {
    ...info,
    scores,
    dynamic_change_pct: scores.dynamic_ratio === null ? null : (scores.dynamic_ratio - 1) * 100,
  }
}

/**
 * Garde le dernier chargement de chaque mois (un mois rechargé apparaît plusieurs fois
 * dans mi_load_runs), puis trie du mois le plus récent au plus ancien.
 */
export function latestLoadPerMonth(runs: LoadRun[]): LoadRun[] {
  const byMonth = new Map<string, LoadRun>()
  for (const run of runs) {
    const kept = byMonth.get(run.month)
    if (!kept || run.loaded_at > kept.loaded_at) byMonth.set(run.month, run)
  }
  return [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month))
}

/**
 * Transforme des comptes (province ou secteur → offres) en parts du total, triées de la plus
 * grande à la plus petite (à égalité, par ordre alphabétique, pour un ordre stable).
 * Le total est la somme des lignes : pour les secteurs, ce sont donc les offres directes.
 */
export function toBreakdown(rows: { label: string; n_postings: number }[]): BreakdownItem[] {
  const total = rows.reduce((sum, row) => sum + row.n_postings, 0)
  return rows
    .map(row => ({ ...row, share: total > 0 ? row.n_postings / total : 0 }))
    .sort((a, b) => b.n_postings - a.n_postings || a.label.localeCompare(b.label))
}

/**
 * La comparaison principale de la page Méthode : part du groupe automatisable et du groupe
 * témoin dans les offres du Canada, par année (janvier à octobre), en offres uniques, sans
 * minimum d'offres, toutes FEER confondues. Les autres variantes sont des contrôles.
 * Évolution = part de la dernière année ÷ part de la première − 1, en %.
 */
export function toGroupComparison(rows: GroupShareYearly[]): GroupComparison {
  const main = rows.filter(r => r.version === 'unique' && r.variant === 'sans minimum' && r.feer === 'toutes')
  const share = (group: string, year: number) =>
    main.find(r => r.group_name === group && r.year === year)?.group_share ?? null
  const years = [...new Set(main.map(r => r.year))].sort((a, b) => a - b)
  const series = years.map(year => ({
    year, automatable: share('automatisable', year), control: share('témoin', year),
  }))
  const change = (key: 'automatable' | 'control') => {
    const first = series[0]?.[key] ?? null
    const last = series[series.length - 1]?.[key] ?? null
    return first && last !== null ? (last / first - 1) * 100 : null
  }
  return { series, automatableChangePct: change('automatable'), controlChangePct: change('control') }
}

/**
 * Le résumé des tests de robustesse de la page Méthode : la plus faible corrélation de
 * Spearman et le plus petit nombre de métiers restés dans le top 20, tous tests confondus.
 * Les valeurs absentes sont ignorées ; sans aucune valeur, le résultat est null.
 */
export function summarizeRobustness(rows: ScoreRobustness[]): { minSpearman: number | null; minTop20Kept: number | null } {
  const min = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v !== null)
    return known.length ? Math.min(...known) : null
  }
  return { minSpearman: min(rows.map(r => r.spearman)), minTop20Kept: min(rows.map(r => r.top20_kept)) }
}

/**
 * Les familles de tâches prêtes à afficher : chaque famille reçoit ses métiers (par ordre
 * alphabétique) et sa Dynamique en %. Ordre : de la famille qui a le plus d'offres à celle
 * qui en a le moins, et « autres » (un groupe hétérogène) toujours à la fin.
 */
export function toTaskFamilies(rows: TaskFamilyRow[], members: OccupationFamilyRow[]): TaskFamily[] {
  return rows
    .map(row => ({
      ...row,
      dynamic_change_pct: row.dynamic_ratio === null ? null : (row.dynamic_ratio - 1) * 100,
      occupations: members
        .filter(m => m.family_code === row.family_code)
        .map(m => ({ noc21_code: m.noc21_code, noc21_name: m.mi_occupations.noc21_name }))
        .sort((a, b) => a.noc21_name.localeCompare(b.noc21_name)),
    }))
    .sort((a, b) => Number(a.family_code === 'autres') - Number(b.family_code === 'autres')
      || b.n_postings_12m - a.n_postings_12m)
}

/**
 * Les métiers qui montent (ou reculent) le plus sur un an, parmi ceux qui ont une Dynamique.
 * notedCodes : les codes qui ont une note documentée (notes.ts), signalés sur le tableau de bord.
 */
export function topMovers(
  showcase: OccupationSummary[], notedCodes: string[], n = 3,
): { rising: Mover[]; falling: Mover[] } {
  const measured: Mover[] = showcase
    .filter(o => o.dynamic_change_pct !== null)
    .map(o => ({
      noc21_code: o.noc21_code,
      name: o.noc21_name,
      change_pct: o.dynamic_change_pct as number,
      has_note: notedCodes.includes(o.noc21_code),
    }))
    .sort((a, b) => b.change_pct - a.change_pct)
  return {
    rising: measured.filter(m => m.change_pct > 0).slice(0, n),
    falling: measured.filter(m => m.change_pct < 0).slice(-n).reverse(),  // la plus forte baisse en premier
  }
}

/**
 * Le top des opportunités (V2) : les métiers classés de la vitrine, du meilleur score général au
 * moins bon (à égalité, par code), sans les métiers écartés (EXCLUDED_OPPORTUNITIES, notes.ts).
 * familyByCode : le libellé de la famille de chaque métier.
 */
export function topOpportunities(
  showcase: Pick<OccupationSummary, 'noc21_code' | 'noc21_name' | 'scores'>[],
  familyByCode: Record<string, string>, excludedCodes: string[], n = 10,
): TopOpportunity[] {
  return showcase
    .filter(o => o.scores.overall_score !== null && !excludedCodes.includes(o.noc21_code))
    .map(o => ({
      noc21_code: o.noc21_code,
      name: o.noc21_name,
      family_label: familyByCode[o.noc21_code] ?? null,
      overall_score: o.scores.overall_score as number,
    }))
    .sort((a, b) => b.overall_score - a.overall_score || a.noc21_code.localeCompare(b.noc21_code))
    .slice(0, n)
}

/**
 * La comparaison en base 100 : chaque part est divisée par celle de la première année, × 100.
 * 88 = la part du groupe a baissé de 12 % depuis la première année. Met 2 groupes de tailles
 * très différentes (14 % et 47 % des offres) sur la même échelle.
 */
export function toIndexSeries(series: GroupComparison['series']): { year: number; automatable: number | null; control: number | null }[] {
  const first = series[0]
  const index = (value: number | null, base: number | null | undefined) =>
    value === null || !base ? null : (value / base) * 100
  return series.map(s => ({
    year: s.year,
    automatable: index(s.automatable, first?.automatable),
    control: index(s.control, first?.control),
  }))
}

/** Les colonnes par lesquelles on peut trier la liste des métiers (clé de l'adresse ?tri=). */
export const SORT_KEYS = ['score', 'demande', 'dynamique', 'tension', 'automatisabilite', 'offres', 'evolution'] as const
export type SortKey = (typeof SORT_KEYS)[number]
export type SortOrder = 'desc' | 'asc'

const SORT_VALUE: Record<SortKey, (o: OccupationSummary) => number | null> = {
  score: o => o.scores.overall_score,
  demande: o => o.scores.demand_score,
  dynamique: o => o.scores.dynamic_score,
  tension: o => o.scores.tension_score,
  automatisabilite: o => o.scores.automation_score,
  offres: o => o.scores.n_postings_12m,
  evolution: o => o.dynamic_change_pct,
}

/**
 * La liste des métiers triée par une colonne. Le rang (#) reste celui du score général,
 * quel que soit le tri ; un métier sans valeur (non classé, sans Dynamique…) reste en bas.
 * Une clé ou un ordre inconnus (adresse modifiée à la main) reviennent au tri par défaut.
 */
export function sortOccupations(
  occupations: OccupationSummary[], key: string | undefined, order: string | undefined,
): { rows: (OccupationSummary & { rank: number | null })[]; key: SortKey; order: SortOrder } {
  const sortKey: SortKey = (SORT_KEYS as readonly string[]).includes(key ?? '') ? key as SortKey : 'score'
  const sortOrder: SortOrder = order === 'asc' ? 'asc' : 'desc'
  // Rang du score général : 1 = le meilleur score ; null pour un métier non classé
  const ranked = [...occupations]
    .filter(o => o.scores.overall_score !== null)
    .sort((a, b) => (b.scores.overall_score as number) - (a.scores.overall_score as number))
  const rankOf = new Map(ranked.map((o, i) => [o.noc21_code, i + 1]))
  const value = SORT_VALUE[sortKey]
  const rows = occupations
    .map(o => ({ ...o, rank: rankOf.get(o.noc21_code) ?? null }))
    .sort((a, b) => {
      const va = value(a), vb = value(b)
      if (va === null || vb === null) return Number(va === null) - Number(vb === null)  // les vides en bas
      return sortOrder === 'desc' ? vb - va : va - vb
    })
  return { rows, key: sortKey, order: sortOrder }
}

/** Un texte comparable : minuscules, sans accents, espaces en trop retirés. */
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * La recherche de l'en-tête (?q=…) : les métiers dont le nom contient la recherche, ou dont le
 * code commence par elle. Les majuscules, les accents et les espaces en trop ne comptent pas.
 * Une recherche vide renvoie tous les métiers.
 */
export function filterOccupations<T extends { noc21_code: string; noc21_name: string }>(
  occupations: T[], query: string | undefined,
): T[] {
  const q = fold(query ?? '')
  if (q === '') return occupations
  return occupations.filter(o => fold(o.noc21_name).includes(q) || o.noc21_code.startsWith(q))
}

/** L'adresse de la liste des métiers avec son tri et sa recherche (une recherche vide est omise). */
export function occupationsUrl({ tri, ordre, q }: { tri?: string; ordre?: string; q?: string }): string {
  const params = new URLSearchParams()
  if (tri) params.set('tri', tri)
  if (ordre) params.set('ordre', ordre)
  if (q && q.trim() !== '') params.set('q', q.trim())
  const query = params.toString()
  return query === '' ? '/occupations' : `/occupations?${query}`
}
