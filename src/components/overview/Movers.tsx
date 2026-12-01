import Link from 'next/link'
import type { Mover } from '@/lib/data'
import { DOWN, UP, formatChange } from '@/components/occupations/display'

// Les métiers dont la part des offres a le plus augmenté et le plus baissé sur un an.
// Un cas documenté (notes.ts) porte un astérisque, expliqué en bas du panneau.
function Row({ m, max }: { m: Mover; max: number }) {
  const color = m.change_pct > 0 ? UP : DOWN
  return (
    <li>
      <Link href={`/occupations/${m.noc21_code}`} className="group grid grid-cols-[1.3fr_1fr] items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-[#FAFBFC] transition-colors">
        <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug group-hover:text-[#257b57]">
          {m.name}{m.has_note && <span className="text-[#A0A4A8]"> *</span>}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${color.bar}`} style={{ width: `${max > 0 ? (Math.abs(m.change_pct) / max) * 100 : 0}%` }} />
          </div>
          <span className={`text-[12px] font-black w-12 text-right ${color.text}`}>{formatChange(m.change_pct)}</span>
        </div>
      </Link>
    </li>
  )
}

export default function Movers({ rising, falling }: { rising: Mover[]; falling: Mover[] }) {
  const max = Math.max(...[...rising, ...falling].map(m => Math.abs(m.change_pct)), 0)
  const hasNote = [...rising, ...falling].some(m => m.has_note)
  return (
    <div className="flex flex-col gap-4 h-full">
      <div>
        <p className="text-[11px] font-bold text-[#1A1C1E] mb-1 px-2">Les plus fortes hausses</p>
        <ul>{rising.map(m => <Row key={m.noc21_code} m={m} max={max} />)}</ul>
      </div>
      <div>
        <p className="text-[11px] font-bold text-[#1A1C1E] mb-1 px-2">Les plus fortes baisses</p>
        <ul>{falling.map(m => <Row key={m.noc21_code} m={m} max={max} />)}</ul>
      </div>
      {hasNote && (
        <p className="text-[10px] text-[#A0A4A8] font-medium px-2 mt-auto">* Chiffre à nuancer, expliqué sur la fiche du métier.</p>
      )}
    </div>
  )
}
