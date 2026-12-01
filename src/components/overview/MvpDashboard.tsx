import { formatMonth, formatShare } from '@/components/occupations/display'
import type { Overview } from '@/lib/data'
import FamilyBars from './FamilyBars'
import FamilyModal from './FamilyModal'
import Movers from './Movers'
import MvpSidebar from './MvpSidebar'

// Tableau de bord du MVP (étape 11b), fixe (sans défilement) : 4 KPI, les familles de tâches,
// les métiers qui montent et reculent le plus, et le constat à droite. Les détails s'ouvrent
// ailleurs : une famille par-dessus (?famille=), un métier sur sa fiche.
// L'ancien tableau de bord reste affiché sans le flag (tag Git tableau-de-bord-v0).

const CARD = 'bg-white rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)]'

function Kpi({ value, label, context }: { value: string; label: string; context: string }) {
  return (
    <div className={`${CARD} p-5 h-[105px] flex flex-col justify-between`}>
      <span className="text-3xl font-black text-[#1A1C1E] leading-none whitespace-nowrap">{value}</span>
      <div>
        <h4 className="text-[13px] font-bold text-[#1A1C1E] leading-tight">{label}</h4>
        <p className="text-[10px] text-[#707478] leading-tight mt-0.5">{context}</p>
      </div>
    </div>
  )
}

// Un panneau : un titre simple, puis une phrase qui dit ce qu'on montre.
function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className={`${CARD} p-5 flex flex-col min-h-0`}>
      <h3 className="text-[#1A1C1E] font-bold text-[15px] tracking-tight shrink-0">{title}</h3>
      <p className="text-[11px] text-[#707478] font-medium mt-0.5 mb-3 shrink-0">{subtitle}</p>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}

export default function MvpDashboard({ data, familyCode }: { data: Overview; familyCode?: string }) {
  const { publication: pub, kpis: k, families, movers, finding } = data
  const millions = pub ? `${(pub.n_postings_unique / 1e6).toLocaleString('fr-CA', { maximumFractionDigits: 2 })} M` : '—'
  const period = pub ? `${formatMonth(pub.first_month)} – ${formatMonth(pub.last_month)}` : '—'
  const opened = families.find(f => f.family_code === familyCode)  // un code inconnu n'ouvre rien

  return (
    <div className="flex flex-1 h-full gap-2 shrink-0 overflow-hidden">
      <div className="flex-1 flex flex-col h-full min-w-0 gap-2">
        <header className="shrink-0 px-1 pt-1 pb-1">
          <h1 className="text-[20px] font-black text-[#1A1C1E] tracking-tight leading-tight">
            Les métiers automatisables recrutent-ils encore au Canada ?
          </h1>
          <p className="text-[12px] text-[#707478] font-medium mt-0.5">
            {k.n_showcase} métiers de bureau dont les tâches sont faciles à automatiser, suivis dans les offres du Guichet-Emplois ({period}).
          </p>
        </header>

        <div className="grid grid-cols-4 gap-2 shrink-0">
          <Kpi value={millions} label="Offres analysées" context="Sans doublons ni republications" />
          <Kpi value={String(k.n_showcase)} label="Métiers suivis" context="Tâches faciles à automatiser" />
          <Kpi value={`${k.n_rising} sur ${k.n_with_dynamic}`} label="En hausse sur 1 an" context={`Les ${k.n_falling} autres reculent`} />
          <Kpi value={formatShare(k.automatable_share)} label="Part des offres"
            context={`Pour ces métiers, en ${finding.last_year ?? '—'}`} />
        </div>

        <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
          <Panel title="Familles de tâches" subtitle="Les métiers regroupés par type de travail. Cliquez sur une famille pour le détail.">
            <FamilyBars families={families} />
          </Panel>
          <Panel title="Métiers en hausse et en baisse" subtitle="Évolution sur 1 an de la part de chaque métier dans les offres. Cliquez pour la fiche.">
            <Movers rising={movers.rising} falling={movers.falling} />
          </Panel>
        </div>
      </div>

      <MvpSidebar finding={finding} lastMonth={pub?.last_month ?? null} />
      {opened && <FamilyModal family={opened} />}
    </div>
  )
}
