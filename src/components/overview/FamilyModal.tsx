import Link from 'next/link'
import { X } from 'lucide-react'
import type { OverviewFamily } from '@/lib/data'

// Une famille ouverte par-dessus le tableau de bord, fond flouté. Aucun JavaScript côté
// navigateur : c'est l'adresse /?famille=14 ; le fond, la croix ou Retour reviennent à /.
export default function FamilyModal({ family }: { family: OverviewFamily }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <Link href="/" scroll={false} aria-label="Fermer" className="absolute inset-0 bg-[#1A1C1E]/20 backdrop-blur-sm" />
      <div role="dialog" aria-modal="true" aria-labelledby="family-title"
        className="relative w-full max-w-[640px] max-h-[85vh] overflow-y-auto bg-white rounded-[28px] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.15)]">
        <Link href="/" scroll={false} aria-label="Fermer"
          className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:bg-[#F4F6F8] hover:text-[#1A1C1E]">
          <X className="w-4 h-4" />
        </Link>
        <p className="text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] mb-2">Famille de tâches</p>
        <h2 id="family-title" className="text-2xl font-black text-[#1A1C1E] tracking-tight pr-10">{family.family_label}</h2>
        <div className="space-y-3 mt-5">
          {family.sentences.map(sentence => (
            <p key={sentence} className="text-[13px] text-[#1A1C1E] leading-relaxed">{sentence}</p>
          ))}
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] mt-6 mb-2">
          Les {family.occupations.length} métiers
        </p>
        <div className="flex flex-wrap gap-1.5">
          {family.occupations.map(o => (
            <Link key={o.noc21_code} href={`/occupations/${o.noc21_code}`}
              className="px-2.5 py-1 bg-[#FAFBFC] border border-[#F0F2F4] text-[#1A1C1E] text-[11px] font-bold rounded-[8px] hover:border-[#257b57] hover:text-[#257b57] transition-colors">
              {o.noc21_name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
