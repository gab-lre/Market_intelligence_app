import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react'
import type { OccupationMonth, OccupationSignal } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import { NOTE, SIGNAL_BADGE, TEXT } from '@/components/tasks/display'
import { MonthlyShareChart } from './MonthlyShareChart'

// « Signal » de la fiche métier : un bandeau aux couleurs du niveau de la demande (score Demande),
// avec son explication et le sens de la part des offres sur un an, puis la courbe mensuelle. Les mots
// viennent de occupationSignal (src/lib/data/occupation-profile.ts) ; les chiffres sont dans les scores.

const TREND_ICON = { hausse: TrendingUp, stable: ArrowRight, recul: TrendingDown }

export default function SignalCard({ signal, monthly }: { signal: OccupationSignal | null; monthly: OccupationMonth[] }) {
  const Icon = signal?.trend ? TREND_ICON[signal.trend] : null
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Signal" className="mb-4" />
      {signal ? (
        <div className={`rounded-xl px-5 py-4 flex items-center justify-between gap-6 ${SIGNAL_BADGE[signal.level]}`}>
          <div>
            <p className="text-[18px] font-black leading-tight">{signal.title}</p>
            <p className="text-[13px] text-[#4A4E52] mt-1">{signal.detail}</p>
          </div>
          {signal.trendLabel && (
            <p className="flex items-center gap-2 text-[14px] font-bold text-[#1A1C1E] shrink-0">
              {Icon && <Icon className="w-5 h-5" aria-hidden />}
              {signal.trendLabel}
            </p>
          )}
        </div>
      ) : (
        <p className={TEXT}>Pas de signal&nbsp;: ce métier n&apos;a pas de score Demande.</p>
      )}

      <h3 className="text-[13px] font-bold text-[#1A1C1E] mt-6">Part du métier dans les offres, par mois</h3>
      <div className="h-72 mt-3">
        <MonthlyShareChart monthly={monthly} />
      </div>
      <p className={`${NOTE} mt-2`}>
        Offres uniques du métier ÷ offres uniques du Canada. On suit une part, pas un volume&nbsp;: le nombre total
        d&apos;offres est divisé par 2 depuis 2025.
      </p>
    </div>
  )
}
