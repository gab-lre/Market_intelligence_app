import { DepartmentDistributionChart } from '@/components/Charts/DepartmentDistributionChart'
import { formatChange, formatMonth, formatShare } from '@/components/occupations/display'
import type { Overview } from '@/lib/data'
import FamilyCard from './FamilyCard'
import { GroupSharesChart } from './GroupSharesChart'
import MvpSidebar from './MvpSidebar'
import { shortFamilyLabel } from './display'

// Tableau de bord du MVP (étape 11b) : la mise en page de l'ancien tableau de bord
// (5 KPI, 2 graphiques, une liste, une colonne à droite), avec les vraies données.
// L'ancien reste affiché sans le flag (tag Git tableau-de-bord-v0).

const CARD = 'bg-white rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)]'

// trend : une évolution affichée en couleur sous le titre (la carte est trop étroite pour un badge).
function Kpi({ value, title, sub, trend }: { value: string; title: string; sub: string; trend?: { text: string; good: boolean } }) {
  return (
    <div className={`${CARD} p-5 flex flex-col justify-between min-h-[105px]`}>
      <span className="text-3xl font-black text-[#1A1C1E] leading-none text-nowrap mb-2">{value}</span>
      <div>
        <h4 className="text-sm font-bold text-[#1A1C1E] leading-tight mb-0.5">{title}</h4>
        {trend && <p className={`text-[10px] font-bold leading-tight ${trend.good ? 'text-[#257b57]' : 'text-[#C62828]'}`}>{trend.text}</p>}
        <p className="text-[10px] text-[#707478] leading-tight">{sub}</p>
      </div>
    </div>
  )
}

export default function MvpDashboard({ data }: { data: Overview }) {
  const { publication: pub, kpis: k, families } = data
  const millions = pub ? `${(pub.n_postings_unique / 1e6).toLocaleString('fr-CA', { maximumFractionDigits: 2 })} M` : '—'

  return (
    <div className="flex flex-1 h-full gap-2 shrink-0 overflow-hidden">
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        <div className="grid grid-cols-5 gap-2 mb-2 shrink-0">
          <Kpi value={millions} title="Offres uniques"
            sub={pub ? `${formatMonth(pub.first_month)} – ${formatMonth(pub.last_month)}` : '—'} />
          <Kpi value={String(k.n_showcase)} title="Métiers automatisables" sub={`Dans la vitrine, dont ${k.n_ranked} classés`} />
          <Kpi value={`${k.n_rising}/${k.n_with_dynamic}`} title="Métiers en hausse" sub="Part des offres en hausse sur un an" />
          <Kpi value={formatShare(k.automatable_share)} title="Part automatisable"
            sub={`Des offres du Canada en ${k.automatable_year ?? '—'} (janv.–oct.)`}
            trend={k.automatable_change_pct === null ? undefined
              : { text: `${formatChange(k.automatable_change_pct, 1)} depuis ${k.first_year ?? '—'}`, good: k.automatable_change_pct >= 0 }} />
          <Kpi value={pub ? String(pub.n_months) : '—'} title="Mois analysés"
            sub={pub ? `Publiés le ${new Date(pub.published_at).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' })}` : '—'} />
        </div>

        <div className="grid grid-cols-2 gap-2 mb-2 shrink-0 min-h-[190px]">
          <div className={`${CARD} p-4 flex flex-col h-full overflow-hidden`}>
            <h3 className="text-[#1A1C1E] font-bold text-[14px] mb-1 tracking-tight">Familles de tâches (offres sur 12 mois)</h3>
            <div className="flex-1 min-h-0 pl-1">
              <DepartmentDistributionChart
                data={families.map(f => ({ department: shortFamilyLabel(f.family_code, f.family_label), count: f.n_postings_12m }))} />
            </div>
          </div>
          <div className={`${CARD} p-4 flex flex-col h-full overflow-hidden`}>
            <h3 className="text-[#1A1C1E] font-bold text-[14px] mb-1 tracking-tight">Part des offres : automatisables et témoin, par mois</h3>
            <div className="flex-1 min-h-0">
              <GroupSharesChart data={data.monthlyShares} />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto plugin-noscrollbar min-h-0 pb-4">
          <div className="grid grid-cols-2 gap-2">
            {families.map(f => <FamilyCard key={f.family_code} family={f} />)}
          </div>
          <p className="text-[10px] text-[#A0A4A8] font-medium mt-3 px-2">
            « En un an » compare la part des offres des 3 derniers mois à celle des mêmes mois un an plus tôt.
            Familles : sous-grandes catégories de la CNP (moins de 3 métiers : « Autres ») ; tâches : activités OaSIS
            où la famille se distingue le plus.
          </p>
        </div>
      </div>

      <MvpSidebar headline={data.headline} recentLoads={data.recentLoads} />
    </div>
  )
}
