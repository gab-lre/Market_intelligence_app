# Rapport « insights » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une page `/rapport` (mode MVP) qui présente, en 3 pages A4 imprimables, les conclusions des données dans une édition datée et figée, où chaque chiffre vient d'une requête SQL et chaque affirmation est vérifiée par un test.

**Architecture:** `pipeline/report.py` lit `data/market.duckdb` (tables déjà calculées par `scores.py` et `families.py`, plus `pipeline/sql/report_edition.sql`) et écrit `src/lib/data/report-edition.json` (commité, agrégats seulement). `src/lib/data/report-text.ts` rédige les phrases à partir de ce JSON et vérifie les affirmations (`checkClaims`). La page serveur `src/app/rapport/page.tsx` affiche le résultat de `getInsightsReport()`.

**Tech Stack:** Python 3.9 + DuckDB + pytest ; Next.js 16, React 19, TypeScript strict, Tailwind 4, `node --test`. Aucune nouvelle dépendance.

**Spec:** `docs/superpowers/specs/2026-12-03-rapport-insights-design.md`

## Global Constraints

- Aucune nouvelle dépendance (Python : DuckDB et pytest seulement ; JS : celles du `package.json`).
- Code et commentaires en français ; noms de variables et de fonctions en anglais.
- Pages et composants : lecture via `src/lib/data` seulement ; aucun calcul dans `src/app` ni `src/components`.
- `/rapport` n'existe qu'avec `NEXT_PUBLIC_MVP_MODE=1` (404 sinon).
- Mise en page MVP : `PageHeader`, `CardTitle`, cartes `bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]`, `gap-2`.
- Ton : jamais de consigne (« faites », « nous recommandons », « il faut »), jamais de cause (« à cause de », « causé par ») ; on écrit « associé à ».
- Rapport en français ; noms des métiers en anglais, comme dans l'app.
- Le rendu à l'écran des pages existantes ne change pas (seul le menu gagne l'entrée « Rapport »). Les classes ajoutées aux composants partagés sont des variantes `print:` uniquement.
- Façon de travailler de `CLAUDE.md` (« Réalise l'étape N ») : branche depuis `main`, plan présenté à Gabriel, « 👉 À toi » pour ses décisions, commits en français, jamais de push ni de merge, PR < 400 lignes.
- `data/`, `*.duckdb` et `.env*` ne sont jamais commités ; `src/lib/data/report-edition.json` l'est.

## Review Focus

- Une famille avec moins de 30 salaires sur 12 mois : `wage_median` est `null` et le tableau affiche « — », pas 0 $ (tests aux tâches 2 et 5).
- Un même intitulé écrit avec une casse différente (« census enumerator » et « Census Enumerator ») est compté une seule fois dans les intitulés fréquents (test à la tâche 2).
- Le mois anormal (`2026-10`) n'entre jamais dans la moyenne de fin de période, même s'il n'est pas le dernier mois chargé (test à la tâche 1).
- Relancer le script avec la même édition produit un fichier identique, octet pour octet (test à la tâche 3).
- Un cas documenté (`notes.ts` : 11102, 32124, 14110) porte un astérisque partout où son nom apparaît dans le rapport (test à la tâche 5).

## Format du fichier d'édition (interface entre la PR 1 et la PR 2)

`src/lib/data/report-edition.json`, clés triées, indentation de 2, `ensure_ascii=False`. Parts arrondies à 4 décimales, pourcentages à 1 décimale, salaires à 2 décimales. Les valeurs ci-dessous ne sont que des exemples : seuls les clés, les types et les commentaires font foi.

```jsonc
{
  "edition": { "edition_month": "2026-12", "label": "Décembre 2026",
               "first_month": "2023-01", "last_month": "2026-10", "n_postings_unique": 2538709 },
  "trend": {
    // version 'unique', variante 'sans minimum', toutes FEER (teer NULL), janvier → dernier mois chaque année
    "yearly": [{ "year": 2023, "automatable_share": 0.1611, "control_share": 0.4352 }],
    "automatable_change_pct": -11.7, "control_change_pct": 7.2,      // première → dernière année
    "monthly": [{ "month": "2025-01", "flow": "tous", "automatable_share": 0.1843, "n_postings": 59000 }],
    "since_month": "2025-11", "compared_months": 10, "declining_months": 10,  // flux « tous », mois hors anomalie
    "anomaly_months": ["2026-10"],
    "start_months": ["2025-01", "2025-02", "2025-03"], "end_months": ["2026-07", "2026-08", "2026-09"],
    "flows": [{ "flow": "directes", "start_share": 0.12, "end_share": 0.08 }],  // directes, partenaires, tous
    "partner_postings_start": 0.73, "partner_postings_end": 0.61            // part des offres venues des partenaires
  },
  "showcase": {
    "n_occupations": 50, "n_ranked": 48, "n_rising": 8, "n_falling": 40,
    "wage_change_median_pct": 3.3,
    // les 50, triés par change_pct décroissant (null en dernier) ; change_pct = (dynamic_ratio − 1) × 100
    "occupations": [{ "noc21_code": "21232", "name": "Software developers and programmers",
                      "n_postings_12m": 2000, "change_pct": 18.0 }]
  },
  "families": [{ "family_code": "14", "label": "Soutien administratif et logistique",
                 "n_occupations": 10, "n_postings_12m": 15743, "showcase_share": 0.2571,
                 "change_pct": -21.7, "n_rising": 1, "n_falling": 9,
                 "top_provinces": [{ "province": "Ontario", "share": 0.41 }],   // 3 au plus
                 "top_titles": ["administrative assistant"],                      // 3 au plus, en minuscules
                 "wage_median": 24.5, "n_wages": 8000 }],                         // null sous 30 salaires
  "dose": [{ "sample": "all", "n_occupations": 296, "change_per_10_points": -1.6, "t_stat": -2.21 },
           { "sample": "without_category_1", "n_occupations": 210, "change_per_10_points": -0.5, "t_stat": -0.62 }]
}
```

---

## PR 1 — Le fichier d'édition (branche `rapport-edition`)

### Task 0: Préparer la branche

- [ ] **Step 1:** Suivre l'étape 2 de « Façon de travailler » (`CLAUDE.md`) : `git switch main`, `git pull`, supprimer les branches locales fusionnées. La branche courante est `fenetre-lecture` : si elle n'est pas fusionnée dans `main`, ou si `git status` montre d'autres changements que `docs/superpowers/`, **s'arrêter et demander à Gabriel**.
- [ ] **Step 2:** `git switch -c rapport-edition`. Le spec et ce plan (non suivis) partent dans le premier commit de la tâche 1.

### Task 1: Les chiffres de la tendance, de la vitrine et de l'effet de dose

**Files:**
- Create: `pipeline/report.py`, `pipeline/sql/report_edition.sql`
- Test: `pipeline/tests/test_report.py`

**Interfaces:**
- Consumes: tables DuckDB `control_group_shares`, `control_group_monthly`, `occupation_scores`, `noc_names`, `dose_effect`, `task_families`, `occupation_families`, `score_periods`, vue `unique_postings`, macro `hourly_wage` ; `connect` et `DB_PATH`, `ROOT`, `SQL_DIR` de `load.py`.
- Produces: `build_edition(con, edition_month: str) -> dict` (le dict du format ci-dessus) ; constantes `TREND_START = "2025-11"`, `ANOMALY_MONTHS = ["2026-10"]`, `MIN_WAGES = 30`, `EDITION_PATH = ROOT / "src" / "lib" / "data" / "report-edition.json"`.

- [ ] **Step 1: Écrire les tests qui échouent.** Fixture `con` : copier celle de `pipeline/tests/test_publish.py` (mini-base `OCCUPATIONS` / `INSERT_POSTINGS`, `compute_scores`, familles), sans `publish.build_views`. Puis remplacer `control_group_monthly` par une table écrite à la main (flux `tous`, `directes`, `partenaires`, mois de 2025-01 à 2026-10) pour maîtriser les chiffres.

```python
def test_edition_dates(con):
    e = report.build_edition(con, "2026-12")
    assert e["edition"]["edition_month"] == "2026-12" and e["edition"]["label"] == "Décembre 2026"
    assert e["edition"]["last_month"] == <dernier mois de la mini-base>

def test_yearly_uses_main_variant_and_changes(con):
    e = report.build_edition(con, "2026-12")
    years = [r["year"] for r in e["trend"]["yearly"]]
    assert years == sorted(years)
    first, last = e["trend"]["yearly"][0], e["trend"]["yearly"][-1]
    assert e["trend"]["automatable_change_pct"] == round(100 * (last["automatable_share"] / first["automatable_share"] - 1), 1)

def test_anomaly_month_never_in_end_months(con):
    # la table écrite à la main finit en 2026-10 (anomalie) : la fin = 2026-07 à 2026-09
    e = report.build_edition(con, "2026-12")
    assert e["trend"]["end_months"] == ["2026-07", "2026-08", "2026-09"]
    assert e["trend"]["start_months"] == ["2025-01", "2025-02", "2025-03"]

def test_anomaly_excluded_even_when_not_last(con, monkeypatch):
    monkeypatch.setattr(report, "ANOMALY_MONTHS", ["2026-08"])
    e = report.build_edition(con, "2026-12")
    assert "2026-08" not in e["trend"]["end_months"] and len(e["trend"]["end_months"]) == 3

def test_declining_months_counts_monthly_drops_since_trend_start(con):
    # table à la main : « tous » baisse 9 fois sur 10 de 2025-11 à 2026-09
    e = report.build_edition(con, "2026-12")
    assert (e["trend"]["compared_months"], e["trend"]["declining_months"]) == (10, 9)

def test_flows_start_and_end_are_3_month_means(con): ...   # valeurs de la table à la main
def test_partner_postings_share(con): ...                  # n_postings partenaires ÷ tous, mêmes 3 mois
def test_showcase_counts_and_order(con):
    s = report.build_edition(con, "2026-12")["showcase"]
    assert s["n_rising"] + s["n_falling"] == s["n_ranked"]
    changes = [o["change_pct"] for o in s["occupations"] if o["change_pct"] is not None]
    assert changes == sorted(changes, reverse=True)
def test_dose_has_both_samples_in_unique_version(con):
    assert {d["sample"] for d in report.build_edition(con, "2026-12")["dose"]} == {"all", "without_category_1"}
```

- [ ] **Step 2:** `pytest pipeline/tests/test_report.py -v` → FAIL (`ModuleNotFoundError: report`).
- [ ] **Step 3: Implémenter.** `report_edition.sql` crée des tables temporaires `report_*` (une par bloc du JSON) ; `build_edition` les lit et assemble le dict. Règles fixées par le spec :
  - `yearly` : `control_group_shares` avec `version='unique' AND variant='sans minimum' AND teer IS NULL`.
  - `declining_months` : dans le flux `tous`, mois de `TREND_START` au dernier mois hors `ANOMALY_MONTHS` ; une baisse = la part est plus basse que le mois précédent ; `compared_months` = le nombre de comparaisons.
  - `start_months` = les 3 premiers mois de `control_group_monthly` ; `end_months` = les 3 derniers mois hors `ANOMALY_MONTHS` ; les parts de début et de fin = la moyenne simple des 3 parts mensuelles.
  - `showcase` : `occupation_scores` en `unique` et `is_showcase` ; `n_ranked` = `overall_score IS NOT NULL` ; hausse = `dynamic_ratio > 1`, baisse = `< 1` ; `wage_change_median_pct` = `median(wage_change)` des métiers de la vitrine.
  - `dose` : `dose_effect` en `unique` ; `'Tous les métiers notés'` → `all`, `'Sans la grande catégorie 1'` → `without_category_1`.
  - Les mois sont écrits `'%Y-%m'` ; `label` = mois en français + année.
- [ ] **Step 4:** `pytest pipeline/tests/test_report.py -v` → PASS ; `pytest pipeline` → tout passe.
- [ ] **Step 5: Commit**

```bash
git add docs/superpowers pipeline/report.py pipeline/sql/report_edition.sql pipeline/tests/test_report.py
git commit -m "Calcule les chiffres de l'édition du rapport : tendance, vitrine, effet de dose"
```

### Task 2: Les repères par famille

**Files:**
- Modify: `pipeline/sql/report_edition.sql`, `pipeline/report.py`
- Test: `pipeline/tests/test_report.py`

**Interfaces:**
- Produces: la clé `families` du format ci-dessus, triée par `n_postings_12m` décroissant, « Autres métiers » en dernier.

- [ ] **Step 1: Écrire les tests qui échouent** (sur la fixture, en ajoutant des offres de la fenêtre `recent_12m` pour une famille).

```python
def test_family_figures_come_from_task_families(con): ...   # n_postings_12m, change_pct = (ratio − 1) × 100
def test_top_provinces_are_3_largest_shares(con): ...       # parts sur les offres uniques de la famille, 12 mois
def test_titles_are_grouped_case_insensitively(con):
    # 2 « Census Enumerator » + 2 « census enumerator » + 3 « clerk » → le 1er intitulé est « census enumerator » (4)
def test_wage_median_is_null_under_30_wages(con):
    f = <famille avec 29 salaires valides>
    assert f["wage_median"] is None and f["n_wages"] == 29
def test_showcase_shares_sum_to_one(con):
    assert abs(sum(f["showcase_share"] for f in e["families"]) - 1) < 1e-3
```

- [ ] **Step 2:** Les lancer → FAIL.
- [ ] **Step 3: Implémenter.** Offres = `unique_postings` de la période `recent_12m` (`score_periods`), jointes à `occupation_families`. Intitulés : `lower(trim(job_title))`, `job_title IS NOT NULL`, top 3 par nombre (à égalité, ordre alphabétique). Provinces : top 3 par nombre (à égalité, ordre alphabétique), part = offres de la province ÷ offres de la famille. Salaire : `median(hourly_wage(salary_min, salary_max, salary_per))` sur les salaires non NULL ; `NULL` si `n_wages < MIN_WAGES`. `showcase_share` = offres de la famille ÷ offres des 50 métiers.
- [ ] **Step 4:** `pytest pipeline` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Ajoute les repères par famille à l'édition du rapport"`

### Task 3: Écrire le fichier d'édition, le produire et le documenter

**Files:**
- Modify: `pipeline/report.py` (`write_edition`, `main`)
- Create: `src/lib/data/report-edition.json` (produit par le script)
- Modify: `docs/projet.md`, `CLAUDE.md`, `NOTES.md`
- Test: `pipeline/tests/test_report.py`

**Interfaces:**
- Produces: `write_edition(edition: dict, path: Path) -> None` ; ligne de commande `python pipeline/report.py --edition 2026-12` (obligatoire, format `AAAA-MM`).

- [ ] **Step 1: Écrire les tests qui échouent.**

```python
def test_write_is_idempotent(con, tmp_path):
    e = report.build_edition(con, "2026-12")
    report.write_edition(e, tmp_path / "a.json"); report.write_edition(report.build_edition(con, "2026-12"), tmp_path / "b.json")
    assert (tmp_path / "a.json").read_bytes() == (tmp_path / "b.json").read_bytes()
def test_written_file_is_sorted_utf8_json(con, tmp_path): ...   # json.loads == e ; « Décembre » lisible (pas é)
def test_edition_argument_is_required_and_checked():
    with pytest.raises(SystemExit): report.main(["--edition", "décembre"])
```

- [ ] **Step 2:** Les lancer → FAIL.
- [ ] **Step 3:** Implémenter `write_edition` (`json.dumps(..., ensure_ascii=False, indent=2, sort_keys=True) + "\n"`) et `main(argv=None)` avec `argparse`, comme `publish.py`. `main` affiche un court résumé (les chiffres de la synthèse) pour la relecture.
- [ ] **Step 4:** `pytest pipeline` → PASS. Puis, sur la vraie base : `source .venv/bin/activate && python pipeline/report.py --edition 2026-12`, deux fois ; `git diff --stat` ne montre aucun changement au 2ᵉ lancement.
- [ ] **Step 5: Contrôler les chiffres contre le spec** : `automatable_change_pct` = −11,7 ; `control_change_pct` = +7,2 ; 8 familles, toutes avec `change_pct` < 0 ; `n_falling` = 40, `n_rising` = 8 ; Software developers +18 % et 2 000 offres ; dose −1,6 (t = −2,21) puis −0,5 (t = −0,62) ; `declining_months` = 10 sur 10. Tout écart : s'arrêter et l'expliquer à Gabriel (règle 6).
- [ ] **Step 6: Docs.** `docs/projet.md` : section « Rapport insights (étape 11d) » (but, script, format, constantes `TREND_START` et `ANOMALY_MONTHS` et pourquoi) et l'étape 11d dans la liste. `CLAUDE.md` (Pipeline) : la commande `python pipeline/report.py --edition AAAA-MM` (après `families.py`). `NOTES.md` : une ligne.
- [ ] **Step 7: Commit** — `git commit -m "Écrit le fichier d'édition du rapport (édition de décembre 2026)"`, puis la fin de « Façon de travailler » (points 8 à 10 : vérifications, push et PR donnés à Gabriel).

---

## PR 2 — Le texte et la page (branche `rapport-page`, depuis `main` une fois la PR 1 fusionnée)

### Task 4: Les vérifications des affirmations

**Files:**
- Create: `src/lib/data/report-text.ts`, `src/lib/data/report-text.test.mjs`

**Interfaces:**
- Consumes: le format du fichier d'édition ; `fractionWord` de `./families-text.ts`.
- Produces: `type Edition` (le format ci-dessus, en TypeScript) ; `HIGH_VOLUME = 1000` ; `checkClaims(e: Edition): ClaimId[]` qui renvoie les affirmations **fausses** (tableau vide = tout est vrai), avec `type ClaimId = 'gap_opposite' | 'declines_most_months' | 'lower_in_both_flows' | 'most_falling' | 'few_rising' | 'dose_modest'`.

Règles (une par titre écrit à la main) :
- `gap_opposite` : `automatable_change_pct < 0` et `control_change_pct > 0` (titre du rapport et insight 1) ;
- `declines_most_months` : `declining_months >= compared_months - 1` (insight 2, « presque chaque mois ») ;
- `lower_in_both_flows` : `end_share < start_share` pour `directes` et `partenaires` (insight 2) ;
- `most_falling` : toutes les familles ont `change_pct < 0` et `n_falling >= 0.75 × n_ranked` (insight 3) ;
- `few_rising` : `1 <= n_rising <= n_ranked / 4` (insight 4) ;
- `dose_modest` : `all.t_stat <= -1.96` et `|without_category_1.t_stat| < 1.96` (insight 5).

- [ ] **Step 1: Écrire les tests qui échouent.** Le test lit le vrai fichier : `JSON.parse(readFileSync(new URL('./report-edition.json', import.meta.url)))`.

```js
test("toutes les affirmations sont vraies dans l'édition commitée", () => {
  assert.deepEqual(checkClaims(edition), [])
})
test('une famille en hausse fait tomber most_falling', () => {
  const e = structuredClone(edition); e.families[0].change_pct = 3
  assert.deepEqual(checkClaims(e), ['most_falling'])
})
// un test par règle, chacun modifiant un seul champ ; plus « directes en hausse » → ['lower_in_both_flows']
// et « without_category_1.t_stat = −2,5 » → ['dose_modest']
```

- [ ] **Step 2:** `npm test` → FAIL (module introuvable).
- [ ] **Step 3:** Implémenter `checkClaims` (pas d'import avec `@/` : le fichier est chargé tel quel par `node --test`, comme `families-text.ts`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Vérifie les affirmations du rapport contre le fichier d'édition"`

### Task 5: Le texte du rapport

**Files:**
- Modify: `src/lib/data/report-text.ts`, `src/lib/data/report-text.test.mjs`

**Interfaces:**
- Consumes: `checkClaims`, `Edition` ; `OCCUPATION_NOTES` de `./notes.ts`.
- Produces: `buildReport(e: Edition): InsightsReport`, avec

```ts
interface InsightsReport {
  title: string; subtitle: string            // « Édition de décembre 2026 · offres du Guichet-Emplois, janvier 2023 → octobre 2026 »
  essentials: string[]                       // 5 lignes, un chiffre chacune
  insights: { title: string; keyFigure: string; concretely: string; limit: string;
              chart: 'yearly' | 'monthly' | null }[]   // 5 ; chart = graphique à afficher
  reperes: { label: string; postings: string; change: string; provinces: string;
             titles: string; wage: string }[]          // 8 lignes, déjà formatées ; wage = '—' si null
  wageNote: string                            // médiane de la variation des salaires + sa limite
  notSaid: string[]                           // 4 lignes du spec + le biais des travailleurs étrangers temporaires
  footnotes: string[]                         // « * Chiffre à nuancer, expliqué sur la fiche du métier » si un astérisque est utilisé ; renvoi à /methodology pour les groupes
  chartData: { yearly: Edition['trend']['yearly']; monthly: { month: string; share: number }[] }  // monthly = flux « tous »
}
```

`buildReport` lève une erreur si `checkClaims(e)` n'est pas vide : un rapport faux n'est jamais affiché.

Contenu : celui du spec, section 5.1 (insights 1 à 5, groupes nommés, Repères, salaires, « Ce que ces données ne disent pas », astérisques). Le chiffre de l'insight 1 se traduit en « environ 1 offre sur N » avec `N = Math.round(1 / share)` pour la première et la dernière année. Pour l'insight 4 : les métiers en hausse avec `n_postings_12m >= HIGH_VOLUME` sont nommés (« le seul de gros volume » s'il n'y en a qu'un), et le nombre des autres est donné avec « sur de petits volumes ». Formats : réutiliser `int`, `pct` et `signed` (les exporter de `families-text.ts`).

- [ ] **Step 1: Écrire les tests qui échouent.**

```js
test("aucune consigne ni cause hors de « Ce que ces données ne disent pas »", () => {
  const r = buildReport(edition)
  const text = [r.title, r.subtitle, ...r.essentials, ...r.insights.flatMap(i => [i.title, i.keyFigure, i.concretely, i.limit]), r.wageNote].join(' ')
  assert.doesNotMatch(text, /recommand|devr(ie)?z|il faut|faites|à cause|caus[ée]/i)
})
test('5 lignes essentielles et 5 insights, chacun avec une limite', ...)
test("l'insight 1 dit « 1 offre sur 6 » puis « 1 sur 7 »", ...)        // avec l'édition commitée
test('un cas documenté porte un astérisque partout où il apparaît', () => {
  // copie de l'édition où Financial advisors (11102) figure parmi les métiers cités
  // → chaque occurrence de « Financial advisors » est suivie de « * » et footnotes contient la note
})
test('un salaire null s’affiche « — »', ...)
test('buildReport refuse une édition dont une affirmation est fausse', () => {
  const e = structuredClone(edition); e.trend.control_change_pct = -1
  assert.throws(() => buildReport(e), /gap_opposite/)
})
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Rédiger `buildReport`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: 👉 À toi (Gabriel).** Lui montrer le texte complet produit avec l'édition commitée (un script jetable `node -e` qui affiche `buildReport`, ou la sortie d'un test), puis **attendre sa validation**. Ses corrections vont dans `report-text.ts`, et les tests sont mis à jour.
- [ ] **Step 6: Commit** — `git commit -m "Rédige le texte du rapport à partir de l'édition"`

### Task 6: La page `/rapport`, le menu et l'impression

**Files:**
- Create: `src/lib/data/report.ts`, `src/app/rapport/layout.tsx`, `src/app/rapport/page.tsx`, `src/components/report/ReportInsight.tsx`, `src/components/report/ReportCharts.tsx`, `src/components/report/ReportReperes.tsx`, `src/components/report/ReportPrintButton.tsx`
- Modify: `src/lib/data/index.ts`, `src/components/Navigation.tsx`, `src/app/layout.tsx`, `src/components/TopHeader.tsx`, `src/app/globals.css`, `docs/projet.md`, `CLAUDE.md`, `NOTES.md`

**Interfaces:**
- Consumes: `buildReport`, `InsightsReport`.
- Produces: `getInsightsReport(): InsightsReport` (dans `report.ts` : importe `./report-edition.json` et appelle `buildReport`), réexportée par `index.ts` (le nom `getReport` est déjà pris par l'ancienne app).

- [ ] **Step 1:** `src/app/rapport/layout.tsx` : la même garde que `src/app/occupations/layout.tsx` (`if (!isMvpMode) notFound()`).
- [ ] **Step 2:** La page, de haut en bas : `PageHeader` (titre, sous-titre, `actions` = `ReportPrintButton` « Télécharger en PDF », un composant client qui appelle `window.print()` et porte `print:hidden`) ; la carte « L'essentiel » ; les 5 `ReportInsight` (titre-phrase, chiffre clé en grand, « Concrètement », graphique éventuel, « Limite » en gris) ; `ReportReperes` (tableau de 8 lignes, puis `wageNote`) ; la carte « Ce que ces données ne disent pas » avec un lien vers `/methodology` ; les notes de bas de page. Les graphiques (`ReportCharts`) sont en **SVG dessiné côté serveur, sans Recharts** : ils s'impriment à taille fixe, sans le problème de largeur -1. Barres annuelles des 2 groupes pour `yearly`, et ligne mensuelle pour `monthly` ; couleurs `DOWN` (automatisables) et gris neutre (témoin).
- [ ] **Step 3: Menu.** Dans `Navigation.tsx`, une entrée `{ href: '/rapport', label: 'Rapport', icon: FileText, match: p => p.startsWith('/rapport'), onlyInMvp: true }` après « Familles ».
- [ ] **Step 4: Impression** (variantes `print:` seulement) : `print:hidden` sur la racine de `Navigation` et de `TopHeader` ; dans `layout.tsx`, `print:h-auto print:overflow-visible print:bg-white` sur `body`, `print:p-0 print:block` sur le conteneur, `print:overflow-visible` sur la zone qui défile ; dans `globals.css`, `@page { size: A4; margin: 15mm; }`. Les cartes du rapport portent `break-inside-avoid`.
- [ ] **Step 5: Vérifier.** `npm run lint -- --max-warnings=0`, `npm test`, `npm run build` sans erreur ni avertissement nouveau ; `pytest pipeline`. Avec `NEXT_PUBLIC_MVP_MODE=1 npm run dev` : captures Playwright 1440×900 de `/rapport` et des 6 pages du MVP, comparées pixel par pixel aux captures d'avant la branche (seul le menu change) ; `page.pdf({ format: 'A4' })` de `/rapport` : environ 3 pages, sans menu ni barre du haut. Sans le flag : `/rapport` → 404 et le menu n'a pas l'entrée.
- [ ] **Step 6: Docs.** `docs/projet.md` (la page, les vérifications, la procédure d'une 2ᵉ édition : relancer `report.py`, `npm test`, relire le texte), `CLAUDE.md` (« Pages du MVP » : `src/app/rapport/`, `src/components/report/`, `report-text.ts`, `report-edition.json`), `NOTES.md`.
- [ ] **Step 7: Commit** — `git commit -m "Ajoute la page Rapport, son entrée de menu et sa mise en page d'impression (étape 11d)"`, puis la fin de « Façon de travailler » (points 8 à 10).
