// Fonctions de lecture du MVP Guichet-Emplois (tables mi_ de Supabase).
// Les pages les importent depuis '@/lib/data', comme les autres fonctions.
// La version principale des offres est 'unique' (sans republications) : voir docs/projet.md.

import { EXCLUDED_OPPORTUNITIES, OCCUPATION_NOTES } from './notes'
import { occupationProfile, occupationSignal, type ProfileContent } from './occupation-profile'
import occupationProfiles from './occupation-profiles.json'
import oasisDuties from './oasis-duties.json'
import { selectRows } from './supabase'
import {
  isValidNocCode, latestLoadPerMonth, toBreakdown, toGroupComparison, toOccupationSummary, toTaskFamilies,
  type OccupationFamily, type ScoreRowWithOccupation,
} from './transform'
import type {
  DoseEffect, GroupShareMonthly, GroupShareYearly, LoadRun, Methodology, OccupationDetail,
  GuideFacts, OccupationFamilyLabelRow, OccupationFamilyRow, OccupationMonth, OccupationProvince, OccupationSector, OccupationSummary,
  OccupationTitle, Publication, PublicationInfo, TaskFamily, TaskFamilyRow,
  ScorePeriod, ScoreRobustness, ScoreWeights,
} from './types-occupations'

const MAIN_VERSION = 'eq.unique'

/**
 * Les métiers de la liste, du meilleur score général au moins bon (les non classés à la fin, dont
 * les métiers écartés de EXCLUDED_OPPORTUNITIES).
 * Par défaut, la vitrine (50 métiers) ; showcaseOnly = false donne tous les métiers notés.
 */
export async function getOccupations(
  { showcaseOnly = true }: { showcaseOnly?: boolean } = {},
): Promise<OccupationSummary[]> {
  const rows = await selectRows<ScoreRowWithOccupation>('mi_occupation_scores', {
    version: MAIN_VERSION,
    [showcaseOnly ? 'is_showcase' : 'is_scored']: 'eq.true',
    order: 'overall_score.desc.nullslast,noc21_code',
  }, 'mi_occupations')
  // Les métiers écartés passent en fin de liste, comme les autres non classés
  const summaries = rows.map(row => toOccupationSummary(row, EXCLUDED_OPPORTUNITIES))
  return [...summaries.filter(o => o.scores.overall_score !== null), ...summaries.filter(o => o.scores.overall_score === null)]
}

/**
 * La fiche d'un métier : scores, courbe mensuelle, intitulés, provinces et secteurs.
 * null si le code n'existe pas.
 */
export async function getOccupation(code: string): Promise<OccupationDetail | null> {
  if (!isValidNocCode(code)) return null
  const byCode = { noc21_code: `eq.${code}` }

  // Les 6 requêtes partent en même temps (Promise.all) : la page attend la plus lente, pas la somme.
  const [scoreRows, monthly, titles, provinces, sectors, families] = await Promise.all([
    selectRows<ScoreRowWithOccupation>(
      'mi_occupation_scores', { ...byCode, version: MAIN_VERSION }, 'mi_occupations'),
    selectRows<OccupationMonth>('mi_occupation_monthly', { ...byCode, order: 'month' }),
    selectRows<OccupationTitle>('mi_occupation_titles', { ...byCode, order: 'rank' }),
    selectRows<OccupationProvince>('mi_occupation_provinces', byCode),
    selectRows<OccupationSector>('mi_occupation_sectors', byCode),
    selectRows<OccupationFamilyLabelRow>('mi_occupation_families', byCode, 'mi_task_families'),
  ])
  if (scoreRows.length === 0) return null
  const occupation = {
    ...toOccupationSummary(scoreRows[0], EXCLUDED_OPPORTUNITIES),
    monthly,
    titles,
    provinces: toBreakdown(provinces.map(p => ({ label: p.province, n_postings: p.n_postings }))),
    sectors: toBreakdown(sectors.map(s => ({ label: s.sector, n_postings: s.n_postings }))),
    n_direct_postings: sectors.reduce((sum, s) => sum + s.n_postings, 0),
    note: OCCUPATION_NOTES[code] ?? null,
  }
  // Les tâches principales et les interventions : rédigées par IA à partir des tâches OaSIS
  // (occupation-profiles.json, contrôlé par npm run fiches -- verifier) ; le signal : le score Demande
  return {
    ...occupation,
    family_label: families[0]?.mi_task_families?.family_label ?? null,
    profile: occupationProfile(code, occupationProfiles.profiles as Record<string, ProfileContent>,
      oasisDuties.duties as Record<string, string[]>),
    signal: occupationSignal(occupation.scores.demand_score, occupation.dynamic_change_pct),
  }
}

/** La famille de chaque métier de la vitrine, avec son libellé : le filtre de la liste des métiers. */
export async function getOccupationFamilies(): Promise<OccupationFamily[]> {
  const rows = await selectRows<OccupationFamilyLabelRow>('mi_occupation_families', {}, 'mi_task_families')
  return rows.map(r => ({ noc21_code: r.noc21_code, family_code: r.family_code, family_label: r.mi_task_families.family_label }))
}

/** Les familles de tâches de la vitrine et leurs métiers (étape 11), « Autres » en dernier. */
export async function getTaskFamilies(): Promise<TaskFamily[]> {
  const [rows, members] = await Promise.all([
    selectRows<TaskFamilyRow>('mi_task_families'),
    selectRows<OccupationFamilyRow>('mi_occupation_families', {}, 'mi_occupations'),
  ])
  return toTaskFamilies(rows, members)
}

/** Les données de la page Méthode. */
export async function getMethodology(): Promise<Methodology> {
  const [periods, weights, robustness, doseEffect, groupSharesYearly, groupSharesMonthly] =
    await Promise.all([
      selectRows<ScorePeriod>('mi_score_periods', { order: 'period' }),
      selectRows<ScoreWeights>('mi_score_weights', { order: 'is_main.desc,weight_set' }),
      selectRows<ScoreRobustness>('mi_score_robustness', { order: 'comparison,scope' }),
      selectRows<DoseEffect>('mi_dose_effect', { order: 'version,sample_name' }),
      selectRows<GroupShareYearly>('mi_group_shares_yearly', {
        order: 'version,variant,feer,group_name,year',
      }),
      selectRows<GroupShareMonthly>('mi_group_shares_monthly', { order: 'month,flow' }),
    ])
  return {
    periods, weights, robustness, doseEffect, groupSharesYearly, groupSharesMonthly,
    comparison: toGroupComparison(groupSharesYearly),
  }
}

/** Les données de la page Sources : la publication et le dernier chargement de chaque mois. */
export async function getPublication(): Promise<PublicationInfo> {
  const [publications, runs] = await Promise.all([
    selectRows<Publication>('mi_publication'),
    selectRows<LoadRun>('mi_load_runs'),
  ])
  return { publication: publications[0] ?? null, loadRuns: latestLoadPerMonth(runs) }
}

/**
 * Les chiffres de la grille de lecture, affichée sur toutes les pages : offres analysées,
 * période et nombre de métiers de la vitrine. Renvoie null si Supabase ne répond pas, pour
 * que la grille (et l'en-tête qui l'affiche) reste utilisable sans chiffres.
 */
export async function getGuideFacts(): Promise<GuideFacts | null> {
  try {
    const [{ publication }, showcase] = await Promise.all([getPublication(), getOccupations()])
    if (!publication) return null
    return {
      nPostings: publication.n_postings_unique,
      firstMonth: publication.first_month,
      lastMonth: publication.last_month,
      nShowcase: showcase.length,
    }
  } catch {
    return null
  }
}
