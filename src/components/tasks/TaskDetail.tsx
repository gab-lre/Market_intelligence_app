import Link from 'next/link'
import { taskLines, type TaskSummary } from '@/lib/data'
import { formatInt } from '@/components/occupations/display'
import { APPROACH_LABEL, BADGE, BLOCK_TITLE, NOTE } from './display'

// Le détail d'une tâche dépliée : un index des fiches. Une ligne par métier qui la fait, du plus au
// moins demandé : son nom (lien vers sa fiche), ses offres, sa tâche et ses interventions telles que sa
// fiche les nomme, chaque intervention à côté de la tâche qu'elle vise. Le détail de chaque intervention
// (comment, ce qui reste humain) est sur la fiche.

const GRID = 'grid grid-cols-[minmax(0,1.2fr)_110px_minmax(0,1.2fr)_minmax(0,1.4fr)] gap-4'

export default function TaskDetail({ task }: { task: TaskSummary }) {
  return (
    <div className="px-4 pb-5 pt-1 flex flex-col gap-2">
      <p className={NOTE}>
        Les métiers qui font cette tâche, du plus au moins demandé. Le détail de chaque intervention est sur la
        fiche du métier.
      </p>
      <div className={`${GRID} pb-1 border-b border-[#F0F2F4]`}>
        <span className={BLOCK_TITLE}>Métier</span>
        <span className={`${BLOCK_TITLE} text-right`}>Offres, 12 mois</span>
        <span className={BLOCK_TITLE}>Tâche</span>
        <span className={BLOCK_TITLE}>Intervention</span>
      </div>
      <ul className="flex flex-col">
        {task.occupations.map(o => (
          <li key={o.code} className={`${GRID} py-2 border-b border-[#F4F6F8] last:border-b-0 text-[13px] leading-snug`}>
            <Link href={`/occupations/${o.code}`} className="font-bold text-[#1A1C1E] hover:text-[#257b57] hover:underline">
              {o.name}
            </Link>
            <span className="text-right font-bold text-[#1A1C1E]">{formatInt(o.n12m)}</span>
            <span className="col-span-2 grid grid-cols-subgrid gap-y-2">
              {taskLines(o).map(l => (
                <span key={l.task} className="col-span-2 grid grid-cols-subgrid">
                  <span className="text-[#4A4E52]">{l.task}</span>
                  <span className="flex flex-col gap-1">
                    {l.interventions.length === 0 && <span className="text-[#A0A4A8]">—</span>}
                    {l.interventions.map(i => (
                      <span key={i.title} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[#1A1C1E]">{i.title}</span>
                        <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[i.approach]}</span>
                      </span>
                    ))}
                  </span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
