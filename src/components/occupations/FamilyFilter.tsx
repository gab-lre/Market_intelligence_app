import Link from 'next/link'
import { occupationsUrl, type FamilyChip } from '@/lib/data'

// Le filtre par famille de la liste des métiers (étape 11k, à la place de la page Familles) :
// un bouton par famille, avec son nombre de métiers. Le choix passe par l'adresse (?famille=14),
// en gardant le tri et la recherche : aucun JavaScript.
function Chip({ href, label, n, active }: { href: string; label: string; n: number; active: boolean }) {
  return (
    <Link href={href} scroll={false} aria-current={active ? 'true' : undefined}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${active
        ? 'bg-[#257b57] border-[#257b57] text-white'
        : 'bg-[#FAFBFC] border-[#F0F2F4] text-[#1A1C1E] hover:border-[#257b57] hover:text-[#257b57]'}`}>
      {label}
      <span className={active ? 'text-white/70' : 'text-[#A0A4A8]'}>{n}</span>
    </Link>
  )
}

export default function FamilyFilter({ chips, total, famille, tri, ordre, q }: {
  chips: FamilyChip[]; total: number; famille?: string; tri?: string; ordre?: string; q?: string
}) {
  return (
    <nav aria-label="Filtrer par famille" className="bg-white rounded-[24px] px-6 py-4 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-wrap gap-2">
      <Chip href={occupationsUrl({ tri, ordre, q })} label="Tous" n={total} active={!famille} />
      {chips.map(c => (
        <Chip key={c.code} href={occupationsUrl({ tri, ordre, famille: c.code, q })}
          label={c.label} n={c.n} active={famille === c.code} />
      ))}
    </nav>
  )
}
