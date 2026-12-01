import Link from 'next/link'
import { BookOpen, Briefcase, ChevronRight, Database, Layers } from 'lucide-react'
import type { Overview } from '@/lib/data'
import { CARD_TITLE_CLASS } from '@/components/CardTitle'
import { changeColor, formatChange, formatMonth } from '@/components/occupations/display'

// Colonne de droite du tableau de bord MVP : le constat en 2 chiffres, les liens pour
// explorer (à la place des boutons factices de l'ancienne app) et la fraîcheur des données.
const LINKS = [
  { href: '/occupations', label: 'Voir les métiers', sub: 'Classés par score général', icon: Briefcase, dark: true },
  { href: '/families', label: 'Familles de tâches', sub: 'Détail et métiers en hausse', icon: Layers, dark: false },
  { href: '/methodology', label: 'Méthode', sub: 'Scores, groupe témoin, limites', icon: BookOpen, dark: false },
  { href: '/sources', label: 'Sources', sub: 'Licence et chargements', icon: Database, dark: false },
]

function Figure({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="flex-1 bg-[#FAFBFC] border border-[#F0F2F4] rounded-2xl p-3">
      <p className={`text-2xl font-black leading-none ${changeColor(value)}`}>{formatChange(value, 1)}</p>
      <p className="text-[10px] font-bold text-[#707478] mt-1.5 leading-tight">{label}</p>
    </div>
  )
}

export default function MvpSidebar({ finding, lastMonth }: { finding: Overview['finding']; lastMonth: string | null }) {
  return (
    <aside className="w-[320px] h-full bg-[#f4f6f8] flex flex-col shrink-0 z-10 relative">
      <div className="w-full h-full bg-white rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col p-6 gap-6">
        <div>
          <h3 className={CARD_TITLE_CLASS}>Constat</h3>
          <p className="text-[12px] text-[#1A1C1E] font-medium mt-2 mb-3 leading-relaxed">
            Évolution de la part des offres d&apos;emploi au Canada, de {finding.first_year ?? '—'} à {finding.last_year ?? '—'} :
          </p>
          <div className="flex gap-2">
            <Figure value={finding.automatable_change_pct} label="Métiers automatisables" />
            <Figure value={finding.control_change_pct} label="Métiers comparables, peu automatisables" />
          </div>
          <p className="text-[11px] text-[#707478] font-medium mt-3 leading-relaxed">
            Une association n&apos;est pas une preuve de cause.{' '}
            <Link href="/methodology" className="font-bold text-[#257b57] hover:underline">Voir la méthode</Link>
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {LINKS.map(({ href, label, sub, icon: Icon, dark }) => (
            <Link key={href} href={href}
              className={`w-full rounded-[20px] p-4 flex items-center justify-between transition-all ${
                dark ? 'bg-[#1A1C1E] text-white hover:bg-black shadow-lg shadow-black/10'
                     : 'bg-white border-2 border-slate-100 hover:border-[#1A1C1E]'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>
                  <Icon strokeWidth={2.5} className={`w-5 h-5 ${dark ? 'text-white' : 'text-[#1A1C1E]'}`} />
                </div>
                <div className="text-left">
                  <p className={`font-bold text-sm ${dark ? '' : 'text-[#1A1C1E]'}`}>{label}</p>
                  <p className={`text-[10px] font-medium ${dark ? 'text-white/50' : 'text-[#707478]'}`}>{sub}</p>
                </div>
              </div>
              <ChevronRight strokeWidth={2.5} className="w-4 h-4" />
            </Link>
          ))}
        </div>

        <p className="mt-auto text-[11px] text-[#707478] font-medium">
          Données à jour : <span className="font-bold text-[#1A1C1E]">{lastMonth ? formatMonth(lastMonth) : '—'}</span>
          {' · '}Guichet-Emplois
        </p>
      </div>
    </aside>
  )
}
