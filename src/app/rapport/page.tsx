import Link from 'next/link'
import { getTasksReport } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import ReportPrintButton from '@/components/report/ReportPrintButton'
import ReportTask from '@/components/report/ReportTask'
import ReportTaskTable from '@/components/report/ReportTaskTable'

// Le rapport « Tâches automatisables encore demandées » (refonte « Tâches ») : une édition datée et
// figée, qui résume la page Tâches, rédigée dans src/lib/data/tasks-report.ts. La page n'affiche que
// ce qu'elle reçoit. À l'impression : sans ombre, avec un filet, et une carte n'est jamais coupée
// entre 2 pages (sauf CARD_SPLITTABLE, la carte des 5 tâches, qui se coupe entre 2 tâches).
const CARD_SPLITTABLE = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] print:shadow-none print:border print:border-[#E5E7EB]'
const CARD = `${CARD_SPLITTABLE} print:break-inside-avoid`
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
const LINK = 'inline-block mt-3 text-[12px] font-bold text-[#257b57] hover:underline print:hidden'

export default function ReportPage() {
  const report = getTasksReport()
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

      <section className={CARD}>
        <CardTitle title="Le classement des 10 tâches" subtitle="Classées par la demande. Le signal et la tendance sont définis dans les notes, en bas du rapport." />
        <ReportTaskTable rows={report.table} />
      </section>

      <section className={CARD_SPLITTABLE}>
        <CardTitle title="Les 5 tâches les plus demandées" subtitle={report.topTasksIntro} className="mb-5" />
        <div className="flex flex-col gap-6">
          {report.topTasks.map(t => <ReportTask key={t.type} task={t} />)}
        </div>
        <Link href="/taches" className={LINK}>Voir les 10 tâches et tous leurs métiers →</Link>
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
