import Link from 'next/link'
import type { OverviewFamily } from '@/lib/data'
import { changeColor, formatChange, formatInt, formatShare } from '@/components/occupations/display'

// Une famille de tâches : 4 chiffres, ses phrases (gabarit) et ses métiers, dans la fenêtre
// d'une famille du tableau de bord (FamilyModal). La page Familles est devenue un filtre de la liste des métiers.
function Figure({ value, label, className = 'text-[#1A1C1E]' }: { value: string; label: string; className?: string }) {
  return (
    <div>
      <p className={`text-[18px] font-black leading-none ${className}`}>{value}</p>
      <p className="text-[10px] font-bold text-[#A0A4A8] mt-1">{label}</p>
    </div>
  )
}

export default function FamilyContent({ family: f }: { family: OverviewFamily }) {
  return (
    <>
      <div className="flex gap-6">
        <Figure value={String(f.n_occupations)} label="Métiers" />
        <Figure value={formatInt(f.n_postings_12m)} label="Offres en 12 mois" />
        <Figure value={formatShare(f.showcase_share, 0)} label="Part des offres des 50 métiers" />
        <Figure value={formatChange(f.dynamic_change_pct)} label="Évolution sur 1 an" className={changeColor(f.dynamic_change_pct)} />
      </div>
      <div className="space-y-1.5">
        {f.sentences.slice(1).map(sentence => (  // la 1re phrase répète les chiffres ci-dessus
          <p key={sentence} className="text-[12px] text-[#707478] font-medium leading-relaxed">{sentence}</p>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 mt-auto">
        {f.occupations.map(o => (
          <Link key={o.noc21_code} href={`/occupations/${o.noc21_code}`}
            className="px-2.5 py-1 bg-[#FAFBFC] border border-[#F0F2F4] text-[#1A1C1E] text-[10px] font-bold rounded-[8px] hover:border-[#257b57] hover:text-[#257b57] transition-colors">
            {o.noc21_name}
          </Link>
        ))}
      </div>
    </>
  )
}
