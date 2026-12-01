import Link from 'next/link'
import type { OverviewFamily } from '@/lib/data'

// Une famille de tâches : son libellé, ses 3 phrases (gabarit) et ses métiers (liens vers les fiches).
export default function FamilyCard({ family }: { family: OverviewFamily }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col gap-3">
      <h3 className="font-black text-[#1A1C1E] text-[15px] leading-snug">{family.family_label}</h3>
      <div className="space-y-1.5">
        {family.sentences.map(sentence => (
          <p key={sentence} className="text-[12px] text-[#707478] font-medium leading-relaxed">{sentence}</p>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 pt-1">
        {family.occupations.map(o => (
          <Link
            key={o.noc21_code}
            href={`/occupations/${o.noc21_code}`}
            className="px-2.5 py-1 bg-[#FAFBFC] border border-[#F0F2F4] text-[#1A1C1E] text-[10px] font-bold rounded-[8px] hover:border-[#257b57] hover:text-[#257b57] transition-colors"
          >
            {o.noc21_name}
          </Link>
        ))}
      </div>
    </div>
  )
}
