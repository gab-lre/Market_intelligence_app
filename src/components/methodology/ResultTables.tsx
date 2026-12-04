import { TASK_RULES, ruleSolution, type ScoreRobustness, type ScoreWeights } from '@/lib/data'
import { formatDecimal } from '@/components/occupations/display'

// Les 3 tableaux de la page Méthode : les jeux de poids, les tests de robustesse et la règle
// tâche → piste (V2, lue dans TASK_RULES : le tableau suit toujours la règle de l'app).

const TH = 'py-3 px-4 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8]'
const TD = 'py-3 px-4 text-[12px] text-[#707478]'
const TABLE_WRAP = 'overflow-hidden rounded-2xl border border-[#F0F2F4] mt-4'

export function WeightsTable({ weights }: { weights: ScoreWeights[] }) {
  return (
    <div className={TABLE_WRAP}>
      <table className="w-full text-left">
        <thead>
          <tr className="bg-[#FAFBFC] border-b border-[#F0F2F4]">
            <th className={TH}>Jeu de poids</th>
            <th className={`${TH} text-right`}>Demande</th>
            <th className={`${TH} text-right`}>Dynamique</th>
            <th className={`${TH} text-right`}>Tension</th>
            <th className={`${TH} text-right`}>Automatisabilité</th>
          </tr>
        </thead>
        <tbody>
          {weights.map(w => (
            <tr key={w.weight_set} className="border-b border-[#F4F6F8]">
              <td className={`${TD} font-bold text-[#1A1C1E]`}>
                {w.label ?? w.weight_set}
                {w.is_main && <span className="ml-2 text-[10px] font-black uppercase tracking-widest text-[#257b57]">principal</span>}
              </td>
              {[w.demand, w.dynamic, w.tension, w.automation].map((v, i) => (
                <td key={i} className={`${TD} text-right font-bold`}>{v === null ? '—' : `${v} %`}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** « Poids : automation_40 » devient le libellé lisible du jeu de poids. */
function comparisonLabel(comparison: string, weights: ScoreWeights[]): string {
  const set = weights.find(w => comparison === `Poids : ${w.weight_set}`)
  if (set) return `Poids : ${set.label ?? set.weight_set}`
  if (comparison.startsWith('Versions')) return 'Offres uniques contre toutes les offres'
  return comparison
}

export function RobustnessTable({ robustness, weights }: { robustness: ScoreRobustness[]; weights: ScoreWeights[] }) {
  return (
    <div className={TABLE_WRAP}>
      <table className="w-full text-left">
        <thead>
          <tr className="bg-[#FAFBFC] border-b border-[#F0F2F4]">
            <th className={TH}>Ce qu&apos;on change</th>
            <th className={TH}>Métiers comparés</th>
            <th className={`${TH} text-right`}>Spearman</th>
            <th className={`${TH} text-right`}>Restés dans le top 20</th>
          </tr>
        </thead>
        <tbody>
          {robustness.map(r => (
            <tr key={`${r.comparison}-${r.scope}`} className="border-b border-[#F4F6F8]">
              <td className={`${TD} font-bold text-[#1A1C1E]`}>{comparisonLabel(r.comparison, weights)}</td>
              <td className={TD}>{r.scope} ({r.n_occupations ?? '—'})</td>
              <td className={`${TD} text-right font-black text-[#1A1C1E]`}>{formatDecimal(r.spearman)}</td>
              <td className={`${TD} text-right font-bold`}>{r.top20_kept ?? '—'} sur 20</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TaskRulesTable() {
  return (
    <div className={TABLE_WRAP}>
      <table className="w-full text-left">
        <thead>
          <tr className="bg-[#FAFBFC] border-b border-[#F0F2F4]">
            <th className={TH}>Type de tâche</th>
            <th className={TH}>Mots repérés (exemples)</th>
            <th className={TH}>Piste à explorer</th>
          </tr>
        </thead>
        <tbody>
          {TASK_RULES.map(r => {
            const solution = ruleSolution(r)
            return (
              <tr key={r.type} className="border-b border-[#F4F6F8] align-top">
                <td className={`${TD} font-bold text-[#1A1C1E] whitespace-nowrap`}>{r.label}</td>
                <td className={TD}>{r.examples}</td>
                <td className={TD}>{solution.charAt(0).toUpperCase() + solution.slice(1)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
