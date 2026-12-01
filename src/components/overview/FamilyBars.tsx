import Link from 'next/link'
import type { OverviewFamily } from '@/lib/data'
import { changeColor, formatChange, formatShare } from '@/components/occupations/display'

// Les familles de tâches : leur poids dans les offres des 50 métiers (barre neutre) et
// l'évolution de leur part sur un an. Un clic ouvre la famille par-dessus (?famille=).
const HEAD = 'text-[10px] font-bold text-[#A0A4A8]'

export default function FamilyBars({ families }: { families: OverviewFamily[] }) {
  const max = Math.max(...families.map(f => f.showcase_share), 0)
  return (
    <div className="flex flex-col h-full">
      <div className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-3 px-2 pb-2 border-b border-[#F4F6F8]">
        <span className={HEAD}>Famille</span>
        <span className={`${HEAD} text-right leading-tight`}>Part des offres</span>
        <span className={`${HEAD} text-right leading-tight`}>Sur 1 an</span>
      </div>
      <ul className="flex flex-col justify-between flex-1 pt-1">
        {families.map(f => (
          <li key={f.family_code}>
            <Link href={`/?famille=${f.family_code}`} scroll={false}
              className="group grid grid-cols-[1fr_4.5rem_4.5rem] items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-[#FAFBFC] transition-colors">
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug group-hover:text-[#257b57]">{f.family_label}</p>
                <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#94A3B8] rounded-full" style={{ width: `${max > 0 ? (f.showcase_share / max) * 100 : 0}%` }} />
                </div>
              </div>
              <span className="text-[12px] font-bold text-[#1A1C1E] text-right">{formatShare(f.showcase_share, 0)}</span>
              <span className={`text-[12px] font-black text-right ${changeColor(f.dynamic_change_pct)}`}>
                {formatChange(f.dynamic_change_pct)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
