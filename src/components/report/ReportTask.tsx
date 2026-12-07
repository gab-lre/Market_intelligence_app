import Link from 'next/link'
import type { ReportTask as Task } from '@/lib/data'
import { APPROACH_LABEL, BADGE } from '@/components/tasks/display'

// Une des 5 tâches les plus demandées du rapport : son nom, sa phrase, puis 2 métiers qui la font, sur le
// modèle du tableau de la page Métiers (métier, sa tâche, l'intervention possible tirée de sa fiche).
// Le détail de l'intervention est sur la fiche. Le texte vient de src/lib/data/tasks-report.ts.

const TH = 'py-3 px-6 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8]'

export default function ReportTask({ task }: { task: Task }) {
  return (
    <section className="flex flex-col gap-3 print:break-inside-avoid">
      <header>
        <p className="flex items-baseline gap-2">
          <span className="text-[13px] font-black text-[#A0A4A8]">{task.rank}</span>
          <Link href={`/taches#${task.type}`} className="text-[14px] font-black text-[#1A1C1E] hover:text-[#257b57] hover:underline">
            {task.label}
          </Link>
        </p>
        <p className="text-[12px] text-[#707478] mt-0.5">{task.summary}</p>
      </header>
      <div className="rounded-2xl border border-[#F0F2F4] overflow-hidden">
        <table className="w-full text-left">
          <thead className="border-b border-[#F4F6F8]">
            <tr>
              <th className={`${TH} w-[34%]`}>Métier</th>
              <th className={`${TH} w-[30%]`}>Tâche</th>
              <th className={TH}>Intervention possible</th>
            </tr>
          </thead>
          <tbody>
            {task.occupations.map(o => (
              <tr key={o.code} className="border-b border-[#F4F6F8] last:border-b-0">
                <td className="py-4 px-6 align-top">
                  <Link href={`/occupations/${o.code}`} className="font-bold text-[13px] text-[#1A1C1E] leading-snug hover:text-[#257b57]">
                    {o.name}
                  </Link>
                  <p className="text-[11px] text-[#A0A4A8] font-medium mt-0.5">CNP {o.code}</p>
                </td>
                <td className="py-4 px-6 align-top text-[13px] text-[#4A4E52] leading-snug">{o.task}</td>
                <td className="py-4 px-6 align-top">
                  <p className="text-[13px] text-[#1A1C1E] leading-snug">{o.intervention.title}</p>
                  <span className={`${BADGE} mt-1.5 bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[o.intervention.approach]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
