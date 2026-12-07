import Link from 'next/link'
import type { ReportTask as Task } from '@/lib/data'
import { APPROACH_LABEL, BADGE, NOTE } from '@/components/tasks/display'

// Une des 5 tâches les plus demandées du rapport : 2 métiers, la tâche de leur fiche et l'intervention
// possible qu'elle propose (rédigée par IA ; comme la carte « Interventions possibles » de la fiche).
// Le texte vient de src/lib/data/tasks-report.ts.

export default function ReportTask({ task }: { task: Task }) {
  return (
    <section className="flex flex-col gap-2.5 print:break-inside-avoid">
      <header className="flex items-baseline gap-2">
        <span className="text-[13px] font-black text-[#A0A4A8]">{task.rank}</span>
        <Link href={`/taches#${task.type}`} className="text-[14px] font-black text-[#1A1C1E] hover:text-[#257b57] hover:underline">
          {task.label}
        </Link>
        <span className="text-[11px] text-[#707478] truncate">{task.examples}</span>
      </header>
      <div className="grid grid-cols-2 gap-3">
        {task.occupations.map(o => (
          <article key={o.code} className="rounded-[16px] border border-[#F0F2F4] p-4 flex flex-col gap-2">
            <Link href={`/occupations/${o.code}`} className="text-[13px] font-black text-[#1A1C1E] hover:text-[#257b57] hover:underline">
              {o.name}
            </Link>
            <p className={NOTE}>Tâche&nbsp;: <span className="font-bold text-[#1A1C1E]">{o.task}</span></p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-bold text-[#1A1C1E] leading-snug">{o.intervention.title}</span>
              <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[o.intervention.approach]}</span>
            </div>
            <p className="text-[12px] text-[#1A1C1E] leading-relaxed">{o.intervention.how}</p>
            <p className={NOTE}><span className="font-bold text-[#1A1C1E]">Reste humain&nbsp;:</span> {o.intervention.human}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
