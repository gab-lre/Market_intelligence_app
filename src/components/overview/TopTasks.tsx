import Link from 'next/link'
import type { Overview } from '@/lib/data'
import { formatInt } from '@/components/occupations/display'
import { BADGE, SIGNAL_BADGE, SIGNAL_LABEL } from '@/components/tasks/display'

// Question 2 du tableau de bord : les 5 tâches les plus demandées. Un clic ouvre la tâche sur la
// page Tâches, avec ses métiers et leurs fiches.
export default function TopTasks({ data }: { data: Overview['tasks'] }) {
  return (
    <ol className="flex flex-col">
      {data.top.map(t => (
        <li key={t.type}>
          <Link href={`/taches#${t.type}`}
            className="-mx-2 px-2 py-1.5 rounded-lg flex items-center gap-2.5 hover:bg-[#F4F6F8] transition-colors">
            <span className="w-4 shrink-0 text-right text-[11px] font-black text-[#A0A4A8]">{t.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-bold text-[#1A1C1E] leading-tight">{t.label}</span>
              <span className="block truncate text-[10px] text-[#707478] leading-tight">
                {formatInt(t.demand)} offres · {t.nOccupations} métiers
              </span>
            </span>
            <span className={`${BADGE} shrink-0 ${SIGNAL_BADGE[t.signal]}`}>{SIGNAL_LABEL[t.signal]}</span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
