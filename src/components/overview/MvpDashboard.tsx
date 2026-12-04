import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { formatMillions, formatMonth, formatShare } from '@/components/occupations/display'
import type { Overview } from '@/lib/data'
import { CARD_SUBTITLE_CLASS, CARD_TITLE_CLASS } from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import FamilyBars from './FamilyBars'
import FamilyModal from './FamilyModal'
import { IndexChart } from './IndexChart'
import MvpSidebar from './MvpSidebar'

// Tableau de bord du MVP (étape 11b) : une vue d'ensemble fixe, qui renvoie vers les détails.
// Un titre, 4 KPI, le résultat principal (base 100), les familles en bref (un clic en ouvre une
// au centre, ?famille=), et à droite le constat et le top 10 des opportunités (V2).
// L'ancien tableau de bord reste affiché sans le flag (tag Git tableau-de-bord-v0).

const CARD = 'bg-white rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)]'

function Kpi({ value, label, context }: { value: string; label: string; context: string }) {
  return (
    <div className={`${CARD} p-6 h-[112px] flex flex-col justify-between`}>
      <span className="text-3xl font-black text-[#1A1C1E] leading-none whitespace-nowrap">{value}</span>
      <div>
        <h4 className="text-[13px] font-bold text-[#1A1C1E] leading-tight">{label}</h4>
        <p className="text-[10px] text-[#707478] leading-tight mt-0.5">{context}</p>
      </div>
    </div>
  )
}

// Un panneau : un titre, une phrase qui dit ce qu'on montre, et un lien facultatif vers le détail.
function Panel({ title, subtitle, link, children }: {
  title: string; subtitle: string; link?: { href: string; label: string }; children: React.ReactNode
}) {
  return (
    <div className={`${CARD} p-6 flex flex-col min-h-0`}>
      <div className="flex items-baseline justify-between gap-3 shrink-0">
        <h3 className={CARD_TITLE_CLASS}>{title}</h3>
        {link && (
          <Link href={link.href} className="text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1 shrink-0">
            {link.label} <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </div>
      <p className={`${CARD_SUBTITLE_CLASS} mb-3 shrink-0`}>{subtitle}</p>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}

export default function MvpDashboard({ data, familyCode }: { data: Overview; familyCode?: string }) {
  const { publication: pub, kpis: k, families, finding } = data
  const millions = formatMillions(pub?.n_postings_unique ?? null)
  const opened = families.find(f => f.family_code === familyCode)  // un code inconnu n'ouvre rien
  const period = pub ? `de ${formatMonth(pub.first_month)} à ${formatMonth(pub.last_month)}` : ''

  return (
    <div className="flex flex-1 h-full gap-2 shrink-0 overflow-hidden">
      <div className="flex-1 flex flex-col h-full min-w-0 gap-2">
        <PageHeader
          title="Métiers automatisables au Canada"
          subtitle={`Offres d'emploi du Guichet-Emplois pour ${k.n_showcase} métiers de bureau aux tâches faciles à automatiser, ${period}.`}
        />

        <div className="grid grid-cols-4 gap-2 shrink-0">
          <Kpi value={millions} label="Offres analysées" context="Sans doublons ni republications" />
          <Kpi value={String(k.n_showcase)} label="Métiers suivis" context="Tâches faciles à automatiser" />
          <Kpi value={`${k.n_rising} sur ${k.n_with_dynamic}`} label="En hausse sur 1 an" context={`Les ${k.n_falling} autres reculent`} />
          <Kpi value={formatShare(k.automatable_share)} label="Part des offres" context={`Pour ces métiers, en ${finding.last_year ?? '—'}`} />
        </div>

        <div className="grid grid-cols-[1.25fr_1fr] gap-2 flex-1 min-h-0">
          <Panel title="Évolution de la part des offres"
            subtitle={`Base 100 en ${finding.first_year ?? '—'}, de janvier à octobre de chaque année.`}
            link={{ href: '/methodology', label: 'Méthode' }}>
            <IndexChart data={data.indexSeries} />
          </Panel>
          <Panel title="Familles de tâches" subtitle="Part des offres des 50 métiers et évolution sur 1 an."
            link={{ href: '/families', label: 'Voir le détail' }}>
            <FamilyBars families={families} />
          </Panel>
        </div>
      </div>

      <MvpSidebar finding={finding} lastMonth={pub?.last_month ?? null} opportunities={data.opportunities} />
      {opened && <FamilyModal family={opened} />}
    </div>
  )
}
