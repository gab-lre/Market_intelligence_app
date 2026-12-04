import Link from 'next/link'
import { getOpportunitiesReport } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import ReportCase from '@/components/report/ReportCase'
import ReportPrintButton from '@/components/report/ReportPrintButton'

// Le rapport « Où sont les opportunités d'automatisation » (V2) : une édition datée et figée,
// rédigée dans src/lib/data/opportunities-report.ts. La page n'affiche que ce qu'elle reçoit.
// À l'impression : sans ombre, avec un filet, et une carte n'est jamais coupée entre 2 pages
// (sauf CARD_SPLITTABLE, la carte des cas, qui se coupe entre 2 cas ; un titre de famille
// reste avec ses cas).
const CARD_SPLITTABLE = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] print:shadow-none print:border print:border-[#E5E7EB]'
const CARD = `${CARD_SPLITTABLE} print:break-inside-avoid`
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
const LINK = 'inline-block mt-3 text-[12px] font-bold text-[#257b57] hover:underline print:hidden'

export default function ReportPage() {
  const report = getOpportunitiesReport()
  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader title={report.title} subtitle={report.subtitle} actions={<ReportPrintButton />} />

      <section className={CARD}>
        <CardTitle title="L'essentiel" subtitle="Les 4 points à retenir." />
        <ol className="flex flex-col gap-2.5">
          {report.essentials.map((line, i) => (
            <li key={i} className={`flex gap-3 ${TEXT}`}>
              <span className="shrink-0 w-5 h-5 rounded-full bg-[#E6F4EA] text-[#257b57] text-[11px] font-black flex items-center justify-center mt-0.5">{i + 1}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={CARD_SPLITTABLE}>
        <CardTitle title="Les cas, famille par famille" subtitle={report.casesIntro} className="mb-5" />
        <div className="flex flex-col gap-6">
          {report.families.map(family => (
            <div key={family.label}>
              <h3 className="text-[11px] font-black tracking-widest uppercase text-[#B0B4B8] mb-2 print:break-after-avoid">{family.label}</h3>
              <div className="grid grid-cols-2 gap-3">
                {family.cases.map(c => <ReportCase key={c.code} item={c} />)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {report.excluded.map(x => (
        <section key={x.code} className="bg-[#FFF8E1] border border-amber-200 rounded-[24px] p-6 print:break-inside-avoid">
          <CardTitle title="Un code à vérifier" className="mb-2" />
          <p className={TEXT}>{x.text}</p>
          <Link href={`/occupations/${x.code}`} className={LINK}>Voir la fiche du métier →</Link>
        </section>
      ))}

      <section className={CARD}>
        <CardTitle title="Le contexte" />
        <p className={TEXT}>{report.context}</p>
      </section>

      <section className={CARD}>
        <CardTitle title="Ce que ces données ne disent pas" />
        <ul className={`flex flex-col gap-1.5 list-disc pl-5 ${TEXT}`}>
          {report.notSaid.map(line => <li key={line}>{line}</li>)}
        </ul>
        <Link href="/methodology" className={LINK}>Voir la méthode complète →</Link>
        <div className="mt-5 pt-4 border-t border-[#F0F2F4] flex flex-col gap-1">
          {report.footnotes.map(note => <p key={note} className="text-[11px] text-[#707478] leading-relaxed">{note}</p>)}
        </div>
      </section>
    </div>
  )
}
