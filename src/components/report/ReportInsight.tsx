import type { InsightsReport } from '@/lib/data'
import { CARD_TITLE_CLASS } from '@/components/CardTitle'
import { MonthlyShareChart, YearlyIndexChart } from './ReportCharts'

// Une carte du rapport ; à l'impression, sans ombre, avec un filet, et jamais coupée entre 2 pages
// (sauf REPORT_CARD_SPLITTABLE : le tableau des repères, qui se coupe entre 2 lignes).
export const REPORT_CARD_SPLITTABLE = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] print:shadow-none print:border print:border-[#E5E7EB]'
export const REPORT_CARD = `${REPORT_CARD_SPLITTABLE} print:break-inside-avoid`

// Un insight du rapport : le titre-phrase, « Concrètement », la limite, et à droite le
// chiffre clé (avec son graphique s'il en a un).
export default function ReportInsight({ number, insight, chartData }: {
  number: number
  insight: InsightsReport['insights'][number]
  chartData: InsightsReport['chartData']
}) {
  return (
    <section className={`${REPORT_CARD} grid grid-cols-[1fr_300px] gap-8 print:grid-cols-[1fr_220px] print:gap-5`}>
      <div>
        <p className="text-[11px] font-black tracking-widest uppercase text-[#B0B4B8]">Insight {number}</p>
        <h2 className={`${CARD_TITLE_CLASS} mt-1`}>{insight.title}</h2>
        <p className="text-[13px] text-[#1A1C1E] leading-relaxed mt-3">
          <span className="font-bold">Concrètement. </span>{insight.concretely}
        </p>
        <p className="text-[12px] text-[#707478] leading-relaxed mt-3">
          <span className="font-bold">Limite. </span>{insight.limit}
        </p>
      </div>
      {/* Le chiffre clé (et son graphique) est centré en hauteur : seul ou non, il occupe la colonne de la même façon. */}
      <div className="flex flex-col justify-center gap-3">
        <p className="text-[26px] print:text-[20px] font-black tracking-tight leading-tight text-[#1A1C1E]">{insight.keyFigure}</p>
        {insight.chart === 'yearly' && <YearlyIndexChart data={chartData.yearlyIndex} />}
        {insight.chart === 'monthly' && <MonthlyShareChart data={chartData.monthly} />}
      </div>
    </section>
  )
}
