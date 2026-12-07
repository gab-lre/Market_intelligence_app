// Les colonnes lues dans chaque table mi_ de Supabase (le « SELECT » de chaque requête).
// Un test pytest (pipeline/tests/test_app_columns.py) vérifie que chacune existe
// dans les migrations de supabase/migrations/ : une faute de frappe casse la CI, pas l'app en ligne.
// Garder ce format (une table par ligne de clé, des colonnes entre apostrophes) : le test le lit.

export const COLUMNS = {
  mi_occupations: [
    'noc21_code', 'noc21_name', 'teer', 'broad_category', 'automation_index',
    'automation_percentile', 'rc', 'nr', 'ma', 'automation_degree',
    'is_information_work', 'is_showcase',
  ],
  mi_occupation_scores: [
    'version', 'n_postings_12m', 'n_postings_3m', 'n_postings_prev_3m', 'demand_share',
    'dynamic_ratio', 'wage_median_12m', 'wage_median_prev_12m', 'wage_change', 'n_wage_units',
    'demand_score', 'dynamic_score', 'tension_score', 'automation_score', 'overall_score',
    'n_scores', 'is_scored', 'is_showcase', 'unranked_reason',
  ],
  mi_occupation_monthly: [
    'month', 'n_postings_unique', 'share_unique', 'n_postings_all', 'share_all',
    'wage_median', 'n_wages',
  ],
  mi_occupation_titles: ['rank', 'job_title', 'n_postings'],
  mi_occupation_provinces: ['province', 'n_postings'],
  mi_occupation_sectors: ['noc21_code', 'sector', 'n_postings'],
  mi_task_families: [
    'family_code', 'family_label', 'n_occupations', 'n_postings_12m', 'demand_share',
    'dynamic_ratio', 'n_rising', 'n_falling', 'n_without_dynamic', 'activity_1', 'activity_2',
    'activity_3',
  ],
  mi_occupation_families: ['noc21_code', 'family_code'],
  mi_group_shares_yearly: [
    'version', 'variant', 'feer', 'group_name', 'year', 'n_occupations', 'n_postings', 'group_share',
  ],
  mi_group_shares_monthly: ['month', 'flow', 'n_postings', 'automatable_share', 'control_share'],
  mi_score_weights: ['weight_set', 'label', 'demand', 'dynamic', 'tension', 'automation', 'is_main'],
  mi_score_robustness: ['comparison', 'scope', 'n_occupations', 'spearman', 'top20_kept'],
  mi_dose_effect: [
    'version', 'sample_name', 'n_occupations', 'slope', 'r2', 't_stat', 'change_per_10_points',
  ],
  mi_score_periods: ['period', 'start_month', 'end_month'],
  mi_load_runs: ['month', 'loaded_at', 'row_count', 'source_format', 'duration_seconds'],
  mi_publication: [
    'published_at', 'first_month', 'last_month', 'n_months', 'n_postings_all', 'n_postings_unique',
  ],
} as const

export type TableName = keyof typeof COLUMNS
