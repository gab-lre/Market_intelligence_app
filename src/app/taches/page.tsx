import Link from 'next/link'
import { getTasks, SIGNAL_TEXT } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import { formatInt } from '@/components/occupations/display'
import OpenFromHash from '@/components/tasks/OpenFromHash'
import TaskRow, { ROW_GRID } from '@/components/tasks/TaskRow'

// Page Tâches (refonte « Tâches » de la V2) : les tâches répétitives encore demandées, classées
// par la demande des métiers qui les font, avec le signal, la tendance, les domaines et, pour
// les métiers qui ressortent, une proposition rédigée par IA. Tout est calculé dans src/lib/data.

const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const HEAD = 'text-[10px] font-black uppercase tracking-wide text-[#A0A4A8]'
// Une espace insécable avant « : » : la ligne ne commence jamais par la ponctuation.
const NBSP = '\u00a0'

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex-1 bg-[#FAFBFC] border border-[#F0F2F4] rounded-2xl p-4">
      <p className="text-[22px] font-black text-[#1A1C1E] leading-none">{value}</p>
      <p className="text-[12px] text-[#707478] font-medium mt-2 leading-snug">{label}</p>
    </div>
  )
}

export default async function TasksPage() {
  const { ranking, trendSentence, excluded } = await getTasks()
  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <OpenFromHash />
      <PageHeader
        title="Tâches automatisables encore demandées"
        subtitle={`Les tâches répétitives de la description officielle (OaSIS) des ${ranking.nRanked} métiers classés (les métiers suivis qui ont un score général, hors code à vérifier), du plus au moins demandé. Une tâche est demandée par les offres des métiers qui la font.`}
      />

      <section className={`${CARD} flex gap-2`}>
        <Fact value={`${ranking.nWithTasks} métiers sur ${ranking.nRanked}`} label="ont au moins une tâche répétitive dans leur description officielle." />
        <Fact value={`${formatInt(ranking.demandWithTasks)} offres`} label="publiées par ces métiers sur les 12 derniers mois." />
        <div className="flex-1 bg-[#FAFBFC] border border-[#F0F2F4] rounded-2xl p-4 flex items-center">
          <p className="text-[13px] font-bold text-[#1A1C1E] leading-snug">{trendSentence}</p>
        </div>
      </section>

      <section className={CARD}>
        <CardTitle
          title="Le classement"
          subtitle={`Signal fort${NBSP}: la tâche pèse ${SIGNAL_TEXT.fort} ; moyen${NBSP}: ${SIGNAL_TEXT.moyen} ; faible${NBSP}: ${SIGNAL_TEXT.faible}. Tendance${NBSP}: l'évolution sur un an de la part des offres de ces métiers. Un clic déplie la tâche.`}
        />
        <div className={`${ROW_GRID} px-4 pb-2`}>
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
        {excluded.map(o => (
          <p key={o.code} className="mt-3 px-4 text-[11px] text-[#707478]">
            Hors{' '}
            <Link href={`/occupations/${o.code}`} className="font-bold hover:underline">{o.name}</Link>
            &nbsp;: code à vérifier.
          </p>
        ))}
      </section>

      <section className={CARD}>
        <CardTitle title="Ce que ces données ne disent pas" />
        <ul className="flex flex-col gap-2 text-[13px] text-[#1A1C1E] leading-relaxed list-disc pl-5">
          <li>
            <span className="font-bold">Quelles offres citent la tâche.</span>{' '}Les offres ne décrivent pas les tâches.
            La demande d&apos;une tâche est celle des métiers qui la font, d&apos;après leur description officielle,
            et un métier compte dans chacune de ses tâches.
          </li>
          <li>
            <span className="font-bold">Si une proposition convient à un employeur.</span>{' '}Elle est rédigée par IA à
            partir des tâches, sans connaître l&apos;entreprise&nbsp;: volumes, coûts, outils déjà en place et
            faisabilité restent à vérifier. C&apos;est une piste, pas une recommandation.
          </li>
          <li>
            <span className="font-bold">Le secteur de toutes les offres.</span>{' '}Seules les offres directes le donnent.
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
