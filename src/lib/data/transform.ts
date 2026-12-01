// Fonctions pures de la couche Supabase : pas de réseau, pas d'import (sauf des types, effacés).
// Testées par `node --test` dans transform.test.mjs, sans aucune bibliothèque.

import type { LoadRun, OccupationInfo, OccupationScores, OccupationSummary } from './types-occupations'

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
