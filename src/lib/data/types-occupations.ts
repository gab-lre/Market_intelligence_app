// Types du MVP Guichet-Emplois : ce que l'UI reçoit des tables mi_ de Supabase.
// Les noms de champs sont ceux des colonnes (voir supabase/migrations/).
// bigint et double precision arrivent en number ; les mois sont du texte 'AAAA-MM'.

import type { FicheOpportunity } from './fiche-opportunity'
import type { TaskHeadline } from './tasks'

export type OccupationVersion = 'unique' | 'all'

/** Un métier (code CNP 2021) et son indice d'automatisabilité : table mi_occupations. */
export interface OccupationInfo {
  noc21_code: string
  noc21_name: string
  teer: number
  broad_category: number
  automation_index: number | null
  automation_percentile: number | null
  rc: number | null
  nr: number | null
  ma: number | null
  automation_degree: number | null
  is_information_work: boolean
  is_showcase: boolean
}

/** Mesures et scores d'un métier pour une version des offres : table mi_occupation_scores. */
export interface OccupationScores {
  version: OccupationVersion
  n_postings_12m: number | null
  n_postings_3m: number | null
  n_postings_prev_3m: number | null
  demand_share: number | null
  dynamic_ratio: number | null
  wage_median_12m: number | null
  wage_median_prev_12m: number | null
  wage_change: number | null
  n_wage_units: number | null
  demand_score: number | null
  dynamic_score: number | null
  tension_score: number | null
  automation_score: number | null
  overall_score: number | null
  n_scores: number | null
  is_scored: boolean
  is_showcase: boolean
  unranked_reason: string | null
}

/** Ligne de la liste : le métier, ses scores (version 'unique') et la Dynamique en %. */
export interface OccupationSummary extends OccupationInfo {
  scores: OccupationScores
  /** (dynamic_ratio − 1) × 100 : +12 = part en hausse de 12 % sur un an ; null sans Dynamique. */
  dynamic_change_pct: number | null
}

/** Un mois de la courbe de la fiche : table mi_occupation_monthly. */
export interface OccupationMonth {
  month: string
  n_postings_unique: number
  share_unique: number | null
  n_postings_all: number
  share_all: number | null
  wage_median: number | null
  n_wages: number
}

/** Un des 5 intitulés les plus fréquents : table mi_occupation_titles. */
export interface OccupationTitle {
  rank: number
  job_title: string
  n_postings: number
}

/** Une province d'un métier, sur 12 mois : table mi_occupation_provinces. */
export interface OccupationProvince {
  province: string
  n_postings: number
}

/** Un secteur (SCIAN) d'un métier, sur 12 mois, offres directes seulement : mi_occupation_sectors. */
export interface OccupationSector {
  noc21_code: string
  sector: string
  n_postings: number
}

/** Une ligne de répartition affichée sur la fiche : un libellé, ses offres et sa part (0 à 1). */
export interface BreakdownItem {
  label: string
  n_postings: number
  share: number
}

/** Fiche d'un métier. */
export interface OccupationDetail extends OccupationSummary {
  monthly: OccupationMonth[]
  titles: OccupationTitle[]
  /** Les provinces, de la plus grande à la plus petite ; parts des offres du métier sur 12 mois. */
  provinces: BreakdownItem[]
  /** Les secteurs, du plus grand au plus petit ; parts des offres DIRECTES du métier. */
  sectors: BreakdownItem[]
  /** Offres directes sur 12 mois : la base des parts par secteur (les partenaires n'ont pas de secteur). */
  n_direct_postings: number
  /** Note de lecture d'un cas documenté (src/lib/data/notes.ts), ou null. */
  note: string | null
  /** La famille de tâches du métier (vitrine seulement), ou null. */
  family_label: string | null
  /** La carte Opportunité (4 questions) : null pour un métier non classé ou hors de la vitrine. */
  opportunity: FicheOpportunity | null
}

/** La famille d'un métier, avec son libellé : mi_occupation_families jointe à mi_task_families. */
export interface OccupationFamilyLabelRow {
  noc21_code: string
  family_code: string
  mi_task_families: Pick<TaskFamilyRow, 'family_label'>
}

// ─── Familles de tâches (étape 11) ────────────────────────────────────────────

/** Une famille de tâches : table mi_task_families. */
export interface TaskFamilyRow {
  family_code: string
  family_label: string
  n_occupations: number
  n_postings_12m: number
  demand_share: number | null
  dynamic_ratio: number | null
  n_rising: number
  n_falling: number
  n_without_dynamic: number
  activity_1: string | null
  activity_2: string | null
  activity_3: string | null
}

/** La famille d'un métier, avec son nom : table mi_occupation_families jointe à mi_occupations. */
export interface OccupationFamilyRow {
  noc21_code: string
  family_code: string
  mi_occupations: Pick<OccupationInfo, 'noc21_name'>
}

/** Une famille prête à afficher : ses chiffres, sa Dynamique en % et ses métiers. */
export interface TaskFamily extends TaskFamilyRow {
  /** (dynamic_ratio − 1) × 100, comme pour un métier ; null sans Dynamique. */
  dynamic_change_pct: number | null
  occupations: { noc21_code: string; noc21_name: string }[]
}

/** Une famille du tableau de bord : ses chiffres, ses métiers et ses 3 phrases (gabarit). */
export interface OverviewFamily extends TaskFamily {
  /** Part de la famille dans les offres de la vitrine (0 à 1). */
  showcase_share: number
  sentences: string[]
}

/** Un métier qui monte ou recule sur un an (tableau de bord). */
export interface Mover {
  noc21_code: string
  name: string
  /** Évolution de sa part sur un an, en %. */
  change_pct: number
  /** Le chiffre a une explication documentée (notes.ts), à lire sur la fiche. */
  has_note: boolean
}

/** Un métier du top des opportunités (V2), sur le tableau de bord. */
export interface TopOpportunity {
  noc21_code: string
  name: string
  family_label: string | null
  overall_score: number
}

/** Les données du tableau de bord du MVP : getOverview(). */
export interface Overview {
  publication: Publication | null
  kpis: {
    n_showcase: number
    /** Métiers de la vitrine dont la part monte sur un an, parmi ceux qui ont une Dynamique. */
    n_rising: number
    n_with_dynamic: number
    n_falling: number
    /** Part du groupe automatisable dans les offres du Canada, la dernière année (janvier à octobre). */
    automatable_share: number | null
  }
  families: OverviewFamily[]
  movers: { rising: Mover[]; falling: Mover[] }
  /** Les 5 tâches les plus demandées (la page Tâches) et le nombre de tâches classées. */
  tasks: { top: TaskHeadline[]; n_tasks: number }
  /** Part des offres des 2 groupes, base 100 la première année (janvier à octobre). */
  indexSeries: { year: number; automatable: number | null; control: number | null }[]
  /** Le constat : évolution de la part des 2 groupes de la première à la dernière année, en %. */
  finding: {
    automatable_change_pct: number | null
    control_change_pct: number | null
    first_year: number | null
    last_year: number | null
  }
}

// ─── Page Méthode ────────────────────────────────────────────────────────────

export interface GroupShareYearly {
  version: OccupationVersion
  variant: string
  feer: string
  group_name: string
  year: number
  n_occupations: number | null
  n_postings: number | null
  group_share: number | null
}

/** La comparaison principale, prête pour le graphique de la page Méthode (toGroupComparison). */
export interface GroupComparison {
  /** Une ligne par année : parts (0 à 1) du groupe automatisable et du groupe témoin. */
  series: { year: number; automatable: number | null; control: number | null }[]
  /** Évolution de la part entre la première et la dernière année, en %. */
  automatableChangePct: number | null
  controlChangePct: number | null
}

export interface GroupShareMonthly {
  month: string
  flow: string
  n_postings: number | null
  automatable_share: number | null
  control_share: number | null
}

export interface ScoreWeights {
  weight_set: string
  label: string | null
  demand: number | null
  dynamic: number | null
  tension: number | null
  automation: number | null
  is_main: boolean
}

export interface ScoreRobustness {
  comparison: string
  scope: string
  n_occupations: number | null
  spearman: number | null
  top20_kept: number | null
}

export interface DoseEffect {
  version: string
  sample_name: string
  n_occupations: number | null
  slope: number | null
  r2: number | null
  t_stat: number | null
  change_per_10_points: number | null
}

export interface ScorePeriod {
  period: string
  start_month: string
  end_month: string
}

export interface Methodology {
  periods: ScorePeriod[]
  weights: ScoreWeights[]
  robustness: ScoreRobustness[]
  doseEffect: DoseEffect[]
  groupSharesYearly: GroupShareYearly[]
  groupSharesMonthly: GroupShareMonthly[]
  /** La comparaison principale (offres uniques, sans minimum, toutes FEER). */
  comparison: GroupComparison
}

// ─── Page Sources ────────────────────────────────────────────────────────────

export interface LoadRun {
  month: string
  loaded_at: string
  row_count: number | null
  source_format: string | null
  duration_seconds: number | null
}

export interface Publication {
  published_at: string
  first_month: string
  last_month: string
  n_months: number
  n_postings_all: number
  n_postings_unique: number
}

/** Les chiffres de la grille de lecture : getGuideFacts(). */
export interface GuideFacts {
  /** Offres uniques analysées. */
  nPostings: number
  firstMonth: string
  lastMonth: string
  /** Métiers de la vitrine. */
  nShowcase: number
}

export interface PublicationInfo {
  publication: Publication | null
  /** Le dernier chargement de chaque mois, du mois le plus récent au plus ancien. */
  loadRuns: LoadRun[]
}
