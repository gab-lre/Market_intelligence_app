import Link from 'next/link'
import type { OverviewFamily } from '@/lib/data'
import { changeColor, formatChange, formatShare } from '@/components/occupations/display'

// Les familles de tâches en version compacte : poids dans les offres des 50 métiers (barre
// neutre) et évolution sur un an. Un clic ouvre la famille au centre (?famille=).
// La liste défile dans la carte si la hauteur de l'écran ne suffit pas ; l'en-tête reste fixe.
const HEAD = 'text-[10px] font-bold text-[#A0A4A8]'

export default function FamilyBars({ families }: { families: OverviewFamily[] }) {
  const max = Math.max(...families.map(f => f.showcase_share), 0)
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="grid grid-cols-[1fr_3.5rem_3.5rem] gap-3 px-2 pb-1.5 border-b border-[#F4F6F8]">
        <span className={HEAD}>Famille</span>
        <span className={`${HEAD} text-right`}>Part</span>
        <span className={`${HEAD} text-right`}>Sur 1 an</span>
      </div>
      <ul className="flex-1 min-h-0 overflow-y-auto pt-1 space-y-1">
        {families.map(f => (
          <li key={f.family_code}>
            <Link href={`/?famille=${f.family_code}`} scroll={false}
              className="group grid grid-cols-[1fr_3.5rem_3.5rem] items-center gap-3 rounded-xl px-2 py-1 hover:bg-[#FAFBFC] transition-colors">
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug group-hover:text-[#257b57]">{f.family_label}</p>
                <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#94A3B8] rounded-full" style={{ width: `${max > 0 ? (f.showcase_share / max) * 100 : 0}%` }} />
                </div>
              </div>
              <span className="text-[12px] font-bold text-[#1A1C1E] text-right">{formatShare(f.showcase_share, 0)}</span>
              <span className={`text-[12px] font-black text-right ${changeColor(f.dynamic_change_pct)}`}>{formatChange(f.dynamic_change_pct)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
