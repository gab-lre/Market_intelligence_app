import Link from 'next/link'
import { ArrowRight, X } from 'lucide-react'
import type { OverviewFamily } from '@/lib/data'
import FamilyContent from '@/components/overview/FamilyContent'

// Une famille ouverte au centre du tableau de bord, fond flouté. Aucun JavaScript côté
// navigateur : c'est l'adresse /?famille=14 ; le fond, la croix ou Retour reviennent à /.
export default function FamilyModal({ family }: { family: OverviewFamily }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <Link href="/" scroll={false} aria-label="Fermer" className="absolute inset-0 bg-[#1A1C1E]/20 backdrop-blur-sm" />
      <div role="dialog" aria-modal="true" aria-labelledby="family-title"
        className="relative w-full max-w-[680px] max-h-[85vh] overflow-y-auto bg-white rounded-[24px] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.15)] flex flex-col gap-4">
        <Link href="/" scroll={false} aria-label="Fermer"
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:bg-[#F4F6F8] hover:text-[#1A1C1E]">
          <X className="w-4 h-4" />
        </Link>
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] mb-1">Famille de tâches</p>
          <h2 id="family-title" className="text-[22px] font-black text-[#1A1C1E] tracking-tight pr-10">{family.family_label}</h2>
        </div>
        <FamilyContent family={family} />
        <Link href={`/occupations?famille=${family.family_code}`} className="self-start text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1 pt-2">
          Voir ses métiers <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  )
}
