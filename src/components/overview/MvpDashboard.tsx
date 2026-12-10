import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { changeColor, formatChange, formatMillions, formatMonth } from '@/components/occupations/display'
import type { Overview } from '@/lib/data'
import { CARD_SUBTITLE_CLASS, CARD_TITLE_CLASS } from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import { DemandChart } from './DemandChart'
import InterventionsSummary from './InterventionsSummary'
import TopTasks from './TopTasks'

// Tableau de bord du MVP (étape 11l) : un bloc par question de l'app, chacun titré par sa question et
// mené vers la page qui la détaille. 3 KPI (dont le constat), puis ① quels métiers sont encore demandés
// (graphique Demande × évolution), ② que font-ils (les 5 tâches), ③ comment un cabinet peut intervenir.
// Les versions précédentes : tags Git tableau-de-bord-v0 et, pour celle de l'étape 11b, l'historique.
// À partir de 1024 px : page fixe, sans défilement. Sur un écran peu haut, les cartes se resserrent
// (variantes short, shorter et narrow-short, globals.css) ; sous ~775 px de haut, la page défile au lieu de couper
// une carte (min-h). En dessous de 1024 px (téléphone, tablette) : une colonne qui défile.

const CARD = 'bg-white rounded-2xl border border-[#E6E9EC]'

function Kpi({ value, label, context }: { value: React.ReactNode; label: string; context: React.ReactNode }) {
  return (
    <div className={`${CARD} p-5 sm:p-6 lg:h-[112px] short:h-[104px] short:py-5 flex flex-col justify-between gap-3 lg:gap-0`}>
      <span className="text-3xl font-bold text-[#1A1C1E] leading-none whitespace-nowrap">{value}</span>
      <div>
        <h4 className="text-[13px] font-bold text-[#1A1C1E] leading-tight">{label}</h4>
        <p className="text-[11px] text-[#707478] leading-tight mt-0.5">{context}</p>
      </div>
    </div>
  )
}

// Un bloc : sa question en titre, une phrase qui dit ce qu'on montre, et un lien vers le détail.
function Panel({ title, subtitle, link, children }: {
  title: string; subtitle: string; link: { href: string; label: string }; children: React.ReactNode
}) {
  return (
    <div className={`${CARD} p-5 sm:p-6 short:py-5 flex flex-col min-h-0`}>
      <div className="flex flex-wrap lg:flex-nowrap items-baseline justify-between gap-x-3 gap-y-1 lg:gap-3 shrink-0">
        <h3 className={CARD_TITLE_CLASS}>{title}</h3>
        <Link href={link.href} className="text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1 shrink-0">
          {link.label} <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <p className={`${CARD_SUBTITLE_CLASS} mb-3 short:mb-2 shrink-0`}>{subtitle}</p>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}

export default function MvpDashboard({ data }: { data: Overview }) {
  const { publication: pub, kpis: k, finding: f, demand, interventions: iv } = data
  const updated = pub ? formatMonth(pub.last_month) : '—'

  return (
    <div className="flex flex-1 lg:h-full lg:min-h-[672px] narrow:min-h-[692px] shrink-0 lg:overflow-hidden">
      <div className="flex-1 flex flex-col lg:h-full min-w-0 gap-2">
        <PageHeader
          title="Métiers automatisables au Canada"
          subtitle={`${k.n_showcase} métiers de bureau aux tâches faciles à automatiser · offres du Guichet-Emplois · à jour : ${updated}`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
          <Kpi value={formatMillions(pub?.n_postings_unique ?? null)} label="Offres analysées"
            context={pub ? `De ${formatMonth(pub.first_month)} à ${updated}, sans doublons ni republications` : ''} />
          <Kpi value={`${k.n_rising} sur ${k.n_with_dynamic}`} label="Métiers en hausse sur 1 an"
            context="Leur part des offres monte" />
          <Kpi
            value={<span className={changeColor(f.automatable_change_pct)}>{formatChange(f.automatable_change_pct)}</span>}
            label={`Part des offres automatisables, ${f.first_year ?? '—'} à ${f.last_year ?? '—'}`}
            context={<>Contre {formatChange(f.control_change_pct)} pour des métiers comparables. Pas une cause :{' '}
              <Link href="/methodology" className="font-bold text-[#257b57] hover:underline">méthode</Link></>} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-2 flex-1 lg:min-h-0">
          <Panel title="Quels métiers sont encore demandés ?"
            subtitle="Un point par métier, un clic ouvre sa fiche. Pointillés : la médiane des offres."
            link={{ href: '/occupations', label: `Voir les ${k.n_showcase} métiers` }}>
            <div className="h-[340px] lg:h-full"><DemandChart data={demand} /></div>
          </Panel>

          <div className="grid lg:grid-rows-[auto_1fr] gap-2 lg:min-h-0">
            <Panel title="Que font-ils ?" subtitle="Les 5 tâches automatisables les plus demandées."
              link={{ href: '/taches', label: `Voir les ${data.tasks.n_tasks} tâches` }}>
              <TopTasks data={data.tasks} />
            </Panel>
            <Panel title="Comment un cabinet peut intervenir ?"
              subtitle={`${iv.nInterventions} interventions proposées dans ${iv.nProfiles} fiches, par approche.`}
              link={{ href: '/taches', label: 'Voir par tâche' }}>
              <InterventionsSummary data={iv} />
            </Panel>
          </div>
        </div>
      </div>
    </div>
  )
}
