import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Overview } from '@/lib/data'
import { CARD_TITLE_CLASS } from '@/components/CardTitle'
import { changeColor, formatChange, formatInt, formatMonth } from '@/components/occupations/display'
import { BADGE, SIGNAL_BADGE, SIGNAL_LABEL } from '@/components/tasks/display'

// Colonne de droite du tableau de bord MVP : le constat en 2 chiffres, les 5 tâches les plus
// demandées (refonte « Tâches », à la place du top 10 des métiers) et la fraîcheur des données.

function Figure({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="flex-1 bg-[#FAFBFC] border border-[#F0F2F4] rounded-2xl p-3">
      <p className={`text-2xl font-black leading-none ${changeColor(value)}`}>{formatChange(value, 1)}</p>
      <p className="text-[10px] font-bold text-[#707478] mt-1.5 leading-tight">{label}</p>
    </div>
  )
}

// Les 5 tâches les plus demandées : un clic ouvre la tâche sur la page Tâches, avec ses métiers
// et leurs propositions.
function TopTasks({ data }: { data: Overview['tasks'] }) {
  return (
    <div className="flex flex-col min-h-0">
      <h3 className={CARD_TITLE_CLASS}>Les tâches les plus demandées</h3>
      <p className="text-[11px] text-[#707478] font-medium mt-1 mb-2 leading-snug">
        Tâches répétitives, classées par les offres des métiers qui les font. Un clic ouvre la tâche et ses propositions.
      </p>
      <ol className="flex flex-col">
        {data.top.map(t => (
          <li key={t.type}>
            <Link href={`/taches#${t.type}`}
              className="-mx-2 px-2 py-1.5 rounded-lg flex items-center gap-2.5 hover:bg-[#F4F6F8] transition-colors">
              <span className="w-4 shrink-0 text-right text-[11px] font-black text-[#A0A4A8]">{t.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-bold text-[#1A1C1E] leading-tight">{t.label}</span>
                <span className="block truncate text-[10px] text-[#707478] leading-tight">
                  {formatInt(t.demand)} offres · {t.nOccupations} métiers
                </span>
              </span>
              <span className={`${BADGE} shrink-0 ${SIGNAL_BADGE[t.signal]}`}>{SIGNAL_LABEL[t.signal]}</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/taches" className="mt-2 text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1">
        Voir les {data.n_tasks} tâches <ArrowRight className="w-3 h-3" />
      </Link>
    </div>
  )
}

export default function MvpSidebar({ finding, lastMonth, tasks }: {
  finding: Overview['finding']; lastMonth: string | null; tasks: Overview['tasks']
}) {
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

        <TopTasks data={tasks} />

        <p className="mt-auto text-[11px] text-[#707478] font-medium">
          Données à jour : <span className="font-bold text-[#1A1C1E]">{lastMonth ? formatMonth(lastMonth) : '—'}</span>
          {' · '}Guichet-Emplois
        </p>
      </div>
    </aside>
  )
}
