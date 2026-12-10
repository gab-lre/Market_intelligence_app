import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { TaskSummary } from '@/lib/data'
import { formatInt } from '@/components/occupations/display'

// Le détail d'une tâche dépliée : une carte qui liste les métiers qui la font, du plus au moins demandé,
// sur le modèle du tableau de la page Métiers. Pour chacun : son nom (lien vers sa fiche), ses offres et
// ses tâches de ce type, telles que sa fiche les nomme. Les interventions sont sur la fiche.

const TH = 'py-3 px-6 text-[11px] font-semibold text-[#707478]'

export default function TaskDetail({ task }: { task: TaskSummary }) {
  return (
    <div className="mx-0 sm:mx-4 mb-4 mt-1 rounded-2xl border border-[#F0F2F4] overflow-x-auto">
      <table className="w-full min-w-[560px] sm:min-w-0 text-left">
        <thead className="border-b border-[#F4F6F8]">
          <tr>
            <th className={`${TH} w-[40%]`}>Métier</th>
            <th className={`${TH} text-right`}>Offres 12 mois</th>
            <th className={TH}>Tâches</th>
            <th className="py-3 px-3"></th>
          </tr>
        </thead>
        <tbody>
          {task.occupations.map(o => {
            const href = `/occupations/${o.code}`
            return (
              <tr key={o.code} className="border-b border-[#F4F6F8] last:border-b-0 hover:bg-[#FAFBFC] transition-colors group">
                <td className="py-4 px-6 align-top">
                  <Link href={href} className="font-bold text-[13px] text-[#1A1C1E] leading-snug group-hover:text-[#257b57] transition-colors">
                    {o.name}
                  </Link>
                  <p className="text-[11px] text-[#707478] font-medium mt-0.5">CNP {o.code}</p>
                </td>
                <td className="py-4 px-6 align-top text-right font-bold text-[13px] text-[#1A1C1E]">
                  {formatInt(o.n12m)}
                </td>
                <td className="py-4 px-6 align-top">
                  <ul className="flex flex-col gap-1 text-[13px] text-[#4A4E52] leading-snug">
                    {o.tasks.map(t => <li key={t}>{t}</li>)}
                  </ul>
                </td>
                <td className="py-4 px-3 align-top">
                  <Link
                    href={href}
                    aria-label={`Fiche ${o.name}`}
                    className="w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:text-[#1A1C1E] hover:bg-[#F4F6F8] transition-all opacity-0 group-hover:opacity-100"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
