import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { OverviewFamily } from '@/lib/data'
import { changeColor, formatChange, formatShare } from '@/components/occupations/display'

// Les familles de tâches : leur poids dans la vitrine (barre) et l'évolution de leur part
// sur un an (pastille). Un clic ouvre la famille par-dessus le tableau de bord (?famille=).
export default function FamilyBars({ families }: { families: OverviewFamily[] }) {
  const max = Math.max(...families.map(f => f.showcase_share), 0)
  return (
    <ul className="flex flex-col justify-between h-full">
      {families.map(f => (
        <li key={f.family_code}>
          <Link href={`/?famille=${f.family_code}`} scroll={false}
            className="group grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-[#FAFBFC] transition-colors">
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug group-hover:text-[#257b57]">{f.family_label}</p>
              <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#257b57] rounded-full" style={{ width: `${max > 0 ? (f.showcase_share / max) * 100 : 0}%` }} />
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#707478] w-10 text-right">{formatShare(f.showcase_share, 0)}</span>
            <span className={`text-[11px] font-black w-12 text-right ${changeColor(f.dynamic_change_pct)}`}>
              {formatChange(f.dynamic_change_pct)}
            </span>
          </Link>
        </li>
      ))}
      <li className="text-[10px] text-[#A0A4A8] font-medium px-2 flex items-center gap-1">
        Poids dans la vitrine · évolution sur un an · cliquer pour le détail <ChevronRight className="w-3 h-3" />
      </li>
    </ul>
  )
}
