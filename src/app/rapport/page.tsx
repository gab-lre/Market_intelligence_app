import Link from 'next/link'
import { getInsightsReport } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import ReportInsight, { REPORT_CARD, REPORT_CARD_SPLITTABLE } from '@/components/report/ReportInsight'
import ReportPrintButton from '@/components/report/ReportPrintButton'
import ReportReperes from '@/components/report/ReportReperes'

// Le rapport « insights » (étape 11d) : une édition datée et figée, rédigée dans src/lib/data
// à partir de src/lib/data/report-edition.json. La page n'affiche que ce qu'elle reçoit.
export default function ReportPage() {
  const report = getInsightsReport()
  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader title={report.title} subtitle={report.subtitle} actions={<ReportPrintButton />} />

      <section className={REPORT_CARD}>
        <CardTitle title="L'essentiel" subtitle="Les 5 conclusions du rapport, détaillées plus bas." />
        <ol className="flex flex-col gap-2.5">
          {report.essentials.map((line, i) => (
            <li key={i} className="flex gap-3 text-[13px] text-[#1A1C1E] leading-relaxed">
              <span className="shrink-0 w-5 h-5 rounded-full bg-[#E6F4EA] text-[#257b57] text-[11px] font-black flex items-center justify-center mt-0.5">{i + 1}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
      </section>

      {report.insights.map((insight, i) => (
        <ReportInsight key={insight.title} number={i + 1} insight={insight} chartData={report.chartData} />
      ))}

      <section className={REPORT_CARD_SPLITTABLE}>
        <CardTitle
          title="Repères par famille de métiers"
          subtitle="Offres uniques des 12 derniers mois des 50 métiers suivis : où elles se trouvent, sous quel intitulé et à quel salaire affiché."
        />
        <ReportReperes rows={report.reperes} />
        <p className="text-[12px] text-[#707478] leading-relaxed mt-4">{report.wageNote}</p>
      </section>

      <section className={REPORT_CARD}>
        <CardTitle title="Ce que ces données ne disent pas" />
        <ul className="flex flex-col gap-1.5 list-disc pl-5 text-[13px] text-[#1A1C1E] leading-relaxed">
          {report.notSaid.map(line => <li key={line}>{line}</li>)}
        </ul>
        <Link href="/methodology" className="inline-block mt-4 text-[12px] font-bold text-[#257b57] hover:underline print:hidden">
          Voir la méthode complète →
        </Link>
        <div className="mt-5 pt-4 border-t border-[#F0F2F4] flex flex-col gap-1">
          {report.footnotes.map(note => <p key={note} className="text-[11px] text-[#707478] leading-relaxed">{note}</p>)}
        </div>
      </section>
    </div>
  )
}
