import type { BreakdownItem } from '@/lib/data'
import { MIN_POSTINGS_FOR_SHARES, formatInt, formatShare } from './display'

const MAX_ROWS = 6

// Une répartition de la fiche (provinces ou secteurs) : les 6 plus grandes, puis le reste groupé.
// total = les offres derrière les parts ; sous MIN_POSTINGS_FOR_SHARES, on n'affiche pas de %.
export default function BreakdownCard({ title, subtitle, items, total }: {
  title: string; subtitle: string; items: BreakdownItem[]; total: number
}) {
  const shown = items.slice(0, MAX_ROWS)
  const rest = items.slice(MAX_ROWS)
  const restShare = rest.reduce((sum, item) => sum + item.share, 0)

  return (
    <div className="bg-white rounded-[24px] p-8 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <h3 className="text-[11px] uppercase font-black tracking-widest text-slate-500 border-b-[3px] border-[#257b57] pb-2 inline-block mb-2">{title}</h3>
      <p className="text-[11px] text-slate-400 font-medium mb-5">{subtitle}</p>
      {total < MIN_POSTINGS_FOR_SHARES ? (
        <p className="text-sm text-slate-500">
          Trop peu d&apos;offres ({formatInt(total)}) pour une répartition fiable : il en faut au moins {MIN_POSTINGS_FOR_SHARES}.
        </p>
      ) : (
        <ul className="space-y-3">
          {shown.map(item => (
            <li key={item.label}>
              <div className="flex items-baseline justify-between gap-3 mb-1">
                <span className="text-[13px] font-bold text-[#1A1C1E] line-clamp-1">{item.label}</span>
                <span className="text-[12px] font-black text-[#2b3652] shrink-0">
                  {formatShare(item.share, 0)}
                  <span className="text-[11px] text-slate-400 font-medium"> · {formatInt(item.n_postings)}</span>
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#257b57] rounded-full" style={{ width: `${item.share * 100}%` }} />
              </div>
            </li>
          ))}
          {rest.length > 0 && (
            <li className="text-[11px] text-slate-400 font-medium pt-1">
              + {rest.length} autre{rest.length > 1 ? 's' : ''} ({formatShare(restShare, 0)})
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
