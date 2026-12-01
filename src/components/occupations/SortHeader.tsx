import Link from 'next/link'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { SortKey, SortOrder } from '@/lib/data'

// Un en-tête de colonne cliquable : un clic trie par cette colonne (du plus haut au plus bas),
// un 2e clic inverse l'ordre. Le tri passe par l'adresse (?tri=…&ordre=…) : aucun JavaScript.
export default function SortHeader({ label, sortKey, current, order, className = '' }: {
  label: string; sortKey: SortKey; current: SortKey; order: SortOrder; className?: string
}) {
  const active = current === sortKey
  const next: SortOrder = active && order === 'desc' ? 'asc' : 'desc'
  const Arrow = order === 'desc' ? ArrowDown : ArrowUp
  return (
    <th className={`py-3 text-[10px] font-black uppercase tracking-widest ${className}`}>
      <Link href={`/occupations?tri=${sortKey}&ordre=${next}`} scroll={false}
        aria-sort={active ? (order === 'desc' ? 'descending' : 'ascending') : undefined}
        className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap ${active ? 'text-[#1A1C1E]' : 'text-[#A0A4A8] hover:text-[#1A1C1E]'}`}>
        {label}
        {active && <Arrow className="w-3 h-3" strokeWidth={3} />}
      </Link>
    </th>
  )
}
