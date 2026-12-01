import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import type { Mover } from '@/lib/data'
import { formatChange } from '@/components/occupations/display'

// Les métiers qui montent et reculent le plus : barres de part et d'autre de zéro.
// Un cas documenté (pic d'octobre 2025…) est signalé : l'explication est sur la fiche.
function Row({ m, max }: { m: Mover; max: number }) {
  const up = m.change_pct > 0
  const width = `${max > 0 ? (Math.abs(m.change_pct) / max) * 100 : 0}%`
  return (
    <li>
      <Link href={`/occupations/${m.noc21_code}`} className="group grid grid-cols-[1.3fr_1fr] items-center gap-3 rounded-xl px-2 py-2 hover:bg-[#FAFBFC] transition-colors">
        <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug group-hover:text-[#257b57] flex items-center gap-1.5">
          {m.has_note && (
            <span title="Baisse gonflée par un cas documenté : voir la fiche">
              <AlertTriangle className="w-3.5 h-3.5 text-[#F57F17] shrink-0" />
            </span>
          )}
          <span>{m.name}</span>
        </p>
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden flex">
            <div className={`h-full rounded-full ${up ? 'bg-[#257b57]' : 'bg-[#C62828]'}`} style={{ width }} />
          </div>
          <span className={`text-[11px] font-black w-12 text-right ${up ? 'text-[#257b57]' : 'text-[#C62828]'}`}>{formatChange(m.change_pct)}</span>
        </div>
      </Link>
    </li>
  )
}

export default function Movers({ rising, falling }: { rising: Mover[]; falling: Mover[] }) {
  const max = Math.max(...[...rising, ...falling].map(m => Math.abs(m.change_pct)), 0)
  return (
    <div className="flex flex-col gap-6 h-full">
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-[#257b57] mb-1 px-2">Progressent le plus</p>
        <ul>{rising.map(m => <Row key={m.noc21_code} m={m} max={max} />)}</ul>
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-[#C62828] mb-1 px-2">Reculent le plus</p>
        <ul>{falling.map(m => <Row key={m.noc21_code} m={m} max={max} />)}</ul>
      </div>
      <p className="text-[10px] text-[#A0A4A8] font-medium px-2 mt-auto">
        Évolution de la part des offres sur un an · ⚠ cas expliqué sur la fiche · cliquer pour la fiche
      </p>
    </div>
  )
}
