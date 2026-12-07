import Link from 'next/link'
import type { ReportTask as Task } from '@/lib/data'
import ProposalBox from '@/components/tasks/ProposalBox'

// Une des 5 tâches les plus demandées du rapport : 2 métiers, leur 1re tâche OaSIS de ce type
// (2 lignes au plus ; le texte entier est au survol et sur la page Tâches) et la proposition rédigée par IA.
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
            <p title={o.duty} className="text-[12px] text-[#4A4E52] leading-snug line-clamp-2">«&nbsp;{o.duty}&nbsp;»</p>
            <ProposalBox proposal={o.proposal} />
          </article>
        ))}
      </div>
    </section>
  )
}
