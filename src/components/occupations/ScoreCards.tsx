import type { OccupationDetail } from '@/lib/data'
import { SCORE_KEYS, formatChange, formatScore, formatShare } from './display'

// Les 4 cases de score de la fiche, au style de l'ancienne fiche opportunité.
// Sous chaque score (un rang centile de 0 à 100), la mesure brute qui le produit.
function measures(o: OccupationDetail): Record<(typeof SCORE_KEYS)[number]['key'], string> {
  const s = o.scores
  return {
    demand_score: `${formatShare(s.demand_share, 2)} des offres du Canada (12 mois)`,
    dynamic_score: o.dynamic_change_pct === null
      ? 'Non calculée : moins de 30 offres sur 3 mois'
      : `Part ${formatChange(o.dynamic_change_pct)} sur un an (3 derniers mois)`,
    tension_score: s.wage_change === null
      ? 'Non calculée : trop peu de salaires'
      : `Salaire médian ${formatChange(s.wage_change)} sur un an`,
    automation_score: o.automation_percentile === null
      ? 'Absent d\'OaSIS'
      : `Centile ${Math.round(o.automation_percentile)} de l'indice (516 métiers)`,
  }
}

export default function ScoreCards({ occupation }: { occupation: OccupationDetail }) {
  const help = measures(occupation)
  return (
    <div className="grid grid-cols-4 gap-6">
      {SCORE_KEYS.map(({ key, label }) => {
        const value = occupation.scores[key]
        return (
          <div key={key} className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">{label}</p>
            <p className="text-3xl font-black text-[#2b3652] mb-3">{formatScore(value)}</p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#257b57] rounded-full" style={{ width: `${Math.min(100, value ?? 0)}%` }} />
            </div>
            <p className="text-[10px] text-slate-400 font-medium mt-2">{help[key]}</p>
          </div>
        )
      })}
    </div>
  )
}
