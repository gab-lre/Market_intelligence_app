import Link from 'next/link'
import { BookOpen, Briefcase, ChevronRight, Database } from 'lucide-react'
import type { Overview } from '@/lib/data'
import { formatInt, formatMonth } from '@/components/occupations/display'

// Colonne de droite du tableau de bord MVP : à retenir, liens (à la place des boutons
// factices de l'ancienne app) et derniers chargements. Même cadre que l'ancienne colonne.
const LINKS = [
  { href: '/occupations', label: 'Voir les métiers', sub: 'Classés par score général', icon: Briefcase, dark: true },
  { href: '/methodology', label: 'Méthode', sub: 'Scores, groupe témoin, limites', icon: BookOpen, dark: false },
  { href: '/sources', label: 'Sources', sub: 'Licence et chargements', icon: Database, dark: false },
]

export default function MvpSidebar({ headline, recentLoads }: Pick<Overview, 'headline' | 'recentLoads'>) {
  return (
    <aside className="w-[320px] h-full bg-[#f4f6f8] flex flex-col overflow-y-auto shrink-0 z-10 plugin-noscrollbar relative">
      <div className="w-full h-full bg-white rounded-[32px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col py-6 px-5 relative overflow-y-auto gap-8">
        <div>
          <h3 className="text-[#1A1C1E] font-bold text-[17px] leading-tight mb-3">À retenir</h3>
          <div className="space-y-2">
            {headline.map(sentence => (
              <p key={sentence} className="text-[12px] text-[#1A1C1E] font-medium leading-relaxed">{sentence}</p>
            ))}
            <p className="text-[11px] text-[#707478] font-medium leading-relaxed">
              Ces évolutions sont associées à l&apos;automatisabilité des métiers : elles n&apos;en prouvent pas la cause.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {LINKS.map(({ href, label, sub, icon: Icon, dark }) => (
            <Link
              key={href}
              href={href}
              className={`w-full rounded-[20px] p-4 flex items-center justify-between group transition-all ${
                dark ? 'bg-[#1A1C1E] text-white hover:bg-black shadow-lg shadow-black/10'
                     : 'bg-white border-2 border-slate-100 hover:border-[#1A1C1E]'}`}
            >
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

        <div>
          <h3 className="text-[#1A1C1E] font-bold text-[15px] mb-4">Derniers chargements</h3>
          <ul className="space-y-3">
            {recentLoads.map(run => (
              <li key={run.month} className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#1A1C1E]">{formatMonth(run.month)}</span>
                <span className="text-[11px] font-medium text-[#707478]">{formatInt(run.row_count)} offres</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}
