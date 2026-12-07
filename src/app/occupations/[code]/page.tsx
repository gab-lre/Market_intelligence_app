import { notFound } from 'next/navigation'
import { getOccupation } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import ScoreCards from '@/components/occupations/ScoreCards'
import TasksCard from '@/components/occupations/TasksCard'
import InterventionsCard from '@/components/occupations/InterventionsCard'
import SignalCard from '@/components/occupations/SignalCard'
import BreakdownCard from '@/components/occupations/BreakdownCard'
import { capitalize, formatInt, formatScore } from '@/components/occupations/display'

// Fiche d'un métier : quel métier (en-tête et 4 scores), ce qu'il fait concrètement (tâches
// principales), comment intervenir, puis le signal (la demande et la courbe mensuelle), les
// provinces, les secteurs et les exemples d'intitulés. Les tâches et les interventions sont
// rédigées par IA, pour les métiers de la vitrine seulement. Tout vient de getOccupation.

const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const BADGE = 'px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase rounded-[8px] shadow-sm border'

export default async function OccupationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const o = await getOccupation(code)
  if (!o) notFound()

  const overall = o.scores.overall_score

  return (
    <div className="w-full flex-1 flex flex-col">
      <div className="space-y-2 flex-1">
        <PageHeader
          title={o.noc21_name}
          subtitle={`${formatInt(o.scores.n_postings_12m)} offres uniques sur les 12 derniers mois, dont ${formatInt(o.n_direct_postings)} publiées directement sur le Guichet-Emplois.`}
          actions={<>
            {overall === null ? (
              <span className={`${BADGE} bg-[#FFF8E1] border-amber-200 text-[#F57F17]`}>Non classé</span>
            ) : (
              <span className={`${BADGE} bg-white border-[#257b57]/30 text-[#257b57]`}>Score : {formatScore(overall)}</span>
            )}
            {o.family_label && (
              <span className={`${BADGE} bg-[#F7FBF8] border-[#257b57]/20 text-[#257b57]`}>{o.family_label}</span>
            )}
            <span className={`${BADGE} bg-[#FAFBFC] border-[#F0F2F4] text-[#707478]`}>CNP {o.noc21_code}</span>
            <span className={`${BADGE} bg-[#FAFBFC] border-[#F0F2F4] text-[#707478]`}>FEER {o.teer}</span>
          </>}
        />

        {(o.scores.unranked_reason || o.note) && (
          <div className="bg-[#FFF8E1] border border-amber-200 rounded-[24px] p-6 space-y-2">
            {o.scores.unranked_reason && (
              <p className="text-sm text-[#1A1C1E]"><span className="font-black">Non classé. </span>{o.scores.unranked_reason}.</p>
            )}
            {o.note && <p className="text-sm text-[#1A1C1E]"><span className="font-black">À lire. </span>{o.note}</p>}
          </div>
        )}

        <ScoreCards occupation={o} />

        {o.profile && <TasksCard tasks={o.profile.tasks} />}
        {o.profile && <InterventionsCard interventions={o.profile.interventions} />}

        <SignalCard signal={o.signal} monthly={o.monthly} />

        <div className="grid grid-cols-2 gap-2">
          <BreakdownCard
            title="Provinces"
            subtitle="Part des offres du métier, 12 derniers mois."
            items={o.provinces}
            total={o.scores.n_postings_12m ?? 0}
          />
          <BreakdownCard
            title="Secteurs"
            subtitle={`Offres directes seulement (${formatInt(o.n_direct_postings)}) : les sites partenaires ne donnent pas le secteur.`}
            items={o.sectors}
            total={o.n_direct_postings}
          />
        </div>

        <div className={CARD}>
          <CardTitle title="Exemples d'intitulés" subtitle="Les 5 intitulés les plus fréquents sur les 12 derniers mois." />
          {o.titles.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun intitulé sur la période.</p>
          ) : (
            <ol className="space-y-2">
              {o.titles.map(t => (
                <li key={t.rank} className="flex items-baseline justify-between gap-4 border-b border-[#F4F6F8] pb-2">
                  <span className="text-[13px] font-bold text-[#1A1C1E]">{t.rank}. {capitalize(t.job_title)}</span>
                  <span className="text-[12px] text-slate-400 font-medium shrink-0">{formatInt(t.n_postings)} offres</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
