import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react'
import type { OccupationMonth, OccupationSignal } from '@/lib/data'
import { NOTE, TEXT } from '@/components/tasks/display'
import { changeColor, formatChange } from './display'
import { MonthlyShareChart } from './MonthlyShareChart'

// « Signal » de la fiche métier, sur le modèle des cartes de score (petit libellé, grande valeur) :
// à gauche le niveau de la demande (score Demande) et son explication, à droite l'évolution de la part
// des offres sur un an, puis la courbe mensuelle. Les mots viennent de occupationSignal
// (src/lib/data/occupation-profile.ts).

const TREND_ICON = { hausse: TrendingUp, stable: ArrowRight, recul: TrendingDown }
const LEVEL_STYLE = {
  fort: { title: 'text-[#257b57]' },
  moyen: { title: 'text-[#9A6B12]' },
  faible: { title: 'text-[#707478]' },
}
const LABEL = 'text-[11px] font-semibold text-[#707478]'

export default function SignalCard({ signal, monthly }: { signal: OccupationSignal | null; monthly: OccupationMonth[] }) {
  const Icon = signal?.trend ? TREND_ICON[signal.trend] : null
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC]">
      {signal ? (
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-5 md:gap-8">
          <div>
            <h2 className={LABEL}>Signal</h2>
            <p className={`text-[24px] font-bold leading-tight mt-2 ${LEVEL_STYLE[signal.level].title}`}>{signal.title}</p>
            <p className="text-[12px] text-[#4A4E52] mt-1.5">{signal.detail}</p>
          </div>
          <div className="border-t border-[#F0F2F4] pt-5 md:border-t-0 md:pt-0 md:border-l md:pl-8">
            <p className={LABEL}>Part des offres sur un an</p>
            <p className={`flex items-center gap-2 text-[24px] font-bold leading-tight mt-2 ${changeColor(signal.changePct)}`}>
              {Icon && <Icon className="w-6 h-6" aria-hidden />}
              {formatChange(signal.changePct)}
            </p>
            <p className="text-[12px] text-[#4A4E52] mt-1.5">
              {signal.trendLabel ?? 'Pas d’évolution calculée'} · 3 derniers mois, comparés aux mêmes mois un an plus tôt
            </p>
          </div>
        </div>
      ) : (
        <>
          <h2 className={LABEL}>Signal</h2>
          <p className={`${TEXT} mt-2`}>Pas de signal&nbsp;: ce métier n&apos;a pas de score Demande.</p>
        </>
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
