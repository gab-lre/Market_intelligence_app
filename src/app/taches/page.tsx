import Link from 'next/link'
import { getTasks } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import { formatInt } from '@/components/occupations/display'
import OpenFromHash from '@/components/tasks/OpenFromHash'
import TaskRow, { ROW_COLS } from '@/components/tasks/TaskRow'

// Page Tâches : l'index des fiches. Les 10 types de tâches automatisables des fiches métier, classés
// par la demande des métiers qui les font, avec le signal, la tendance et les domaines ; chaque type se
// déplie sur ses métiers, liés à leur fiche. Tout est calculé dans src/lib/data.

const CARD = 'bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC]'
const HEAD = 'text-[11px] font-semibold text-[#707478]'
// Une espace insécable avant « : » : la ligne ne commence jamais par la ponctuation.
const NBSP = '\u00a0'

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex-1 py-4 first:pt-0 sm:py-0 sm:px-6 sm:first:pl-0">
      <p className="text-[22px] font-bold text-[#1A1C1E] leading-none">{value}</p>
      <p className="text-[12px] text-[#707478] font-medium mt-2 leading-snug">{label}</p>
    </div>
  )
}

export default async function TasksPage() {
  const { ranking, trendSentence } = await getTasks()
  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <OpenFromHash />
      <PageHeader
        title="Tâches automatisables encore demandées"
        subtitle={`Les tâches automatisables des ${ranking.nRanked} métiers classés, de la plus à la moins demandée. La demande d'une tâche, ce sont les offres des métiers qui la font.`}
      />

      <section className={`${CARD} flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[#F0F2F4]`}>
        <Fact value={`${ranking.nWithTasks} métiers sur ${ranking.nRanked}`} label="ont au moins une tâche automatisable sur leur fiche." />
        <Fact value={`${formatInt(ranking.demandWithTasks)} offres`} label="publiées par ces métiers sur les 12 derniers mois." />
        <div className="flex-1 pt-4 sm:pt-0 sm:px-6 flex items-center">
          <p className="text-[13px] font-bold text-[#1A1C1E] leading-snug">{trendSentence}</p>
        </div>
      </section>

      <section className={CARD}>
        <CardTitle
          title="Le classement"
          subtitle={`Signal${NBSP}: le poids de la tâche dans les offres (fort dès 1 offre sur 4, faible sous 1 sur 10). Tendance${NBSP}: son évolution sur un an. Cliquez sur une tâche pour voir ses métiers.`}
        />
        <div className={`hidden lg:grid ${ROW_COLS} px-4 pb-2`}>
          <span className={`${HEAD} text-right`}>#</span>
          <span className={HEAD}>Tâche</span>
          <span className={HEAD}>Demande, 12 mois</span>
          <span className={HEAD}>Signal</span>
          <span className={HEAD}>Tendance, 1 an</span>
          <span className={HEAD}>Domaines</span>
          <span />
        </div>
        <div className="flex flex-col">
          {ranking.tasks.map(t => <TaskRow key={t.type} task={t} />)}
        </div>
      </section>

      <section className={CARD}>
        <CardTitle title="Ce que ces données ne disent pas" />
        <ul className="flex flex-col gap-2 text-[13px] text-[#1A1C1E] leading-relaxed list-disc pl-5">
          <li>
            <span className="font-bold">Quelles offres citent la tâche.</span>{' '}Les offres ne décrivent pas les tâches.
            La demande d&apos;une tâche est celle des métiers qui la font, d&apos;après leur fiche, et un métier compte
            dans chacune de ses tâches.
          </li>
          <li>
            <span className="font-bold">Si une intervention convient à un employeur.</span>{' '}Elle est rédigée par IA à
            partir des tâches du métier, sans connaître l&apos;entreprise&nbsp;: volumes, coûts, outils déjà en place et
            faisabilité restent à vérifier. C&apos;est une piste, pas une recommandation.
          </li>
          <li>
            <span className="font-bold">La cause d&apos;un recul.</span>{' '}Une tendance est un signal, pas une preuve
            d&apos;automatisation.
          </li>
        </ul>
        <p className="mt-3 text-[12px] text-[#707478]">
          <Link href="/methodology" className="font-bold text-[#257b57] hover:underline">Voir la méthode</Link>
        </p>
      </section>
    </div>
  )
}
