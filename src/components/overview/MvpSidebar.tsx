import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Overview } from '@/lib/data'
import { CARD_TITLE_CLASS } from '@/components/CardTitle'
import { changeColor, formatChange, formatMonth, formatScore } from '@/components/occupations/display'

// Colonne de droite du tableau de bord MVP : le constat en 2 chiffres, le top 10 des opportunités
// (V2 : à la place des 4 liens, qui répétaient le menu) et la fraîcheur des données.

function Figure({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="flex-1 bg-[#FAFBFC] border border-[#F0F2F4] rounded-2xl p-3">
      <p className={`text-2xl font-black leading-none ${changeColor(value)}`}>{formatChange(value, 1)}</p>
      <p className="text-[10px] font-bold text-[#707478] mt-1.5 leading-tight">{label}</p>
    </div>
  )
}

// Le top 10 : un clic ouvre la fiche du métier, et sa carte « Opportunité ».
function TopOpportunities({ data }: { data: Overview['opportunities'] }) {
  return (
    <div className="flex flex-col min-h-0">
      <h3 className={CARD_TITLE_CLASS}>Top 10 des opportunités</h3>
      <p className="text-[11px] text-[#707478] font-medium mt-1 mb-2 leading-snug">
        Les métiers au score général le plus haut. Un clic ouvre la fiche : tâches et piste.
      </p>
      <ol className="flex flex-col">
        {data.top.map((o, i) => (
          <li key={o.noc21_code}>
            <Link href={`/occupations/${o.noc21_code}`} title={o.name}
              className="-mx-2 px-2 py-1 rounded-lg flex items-center gap-2.5 hover:bg-[#F4F6F8] transition-colors">
              <span className="w-4 shrink-0 text-right text-[11px] font-black text-[#A0A4A8]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-bold text-[#1A1C1E] leading-tight">{o.name}</span>
                <span className="block truncate text-[10px] text-[#707478] leading-tight">{o.family_label ?? '—'}</span>
              </span>
              <span className="shrink-0 text-[12px] font-black text-[#257b57]">{formatScore(o.overall_score)}</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/occupations" className="mt-2 text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1">
        Voir les {data.n_ranked} métiers classés <ArrowRight className="w-3 h-3" />
      </Link>
      {data.excluded.map(o => (
        <p key={o.noc21_code} className="mt-1.5 text-[10px] text-[#707478] leading-snug">
          Hors{' '}
          <Link href={`/occupations/${o.noc21_code}`} className="font-bold hover:underline">{o.name}</Link>
          &nbsp;: code à vérifier.
        </p>
      ))}
    </div>
  )
}

export default function MvpSidebar({ finding, lastMonth, opportunities }: {
  finding: Overview['finding']; lastMonth: string | null; opportunities: Overview['opportunities']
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

        <TopOpportunities data={opportunities} />

        <p className="mt-auto text-[11px] text-[#707478] font-medium">
          Données à jour : <span className="font-bold text-[#1A1C1E]">{lastMonth ? formatMonth(lastMonth) : '—'}</span>
          {' · '}Guichet-Emplois
        </p>
      </div>
    </aside>
  )
}
