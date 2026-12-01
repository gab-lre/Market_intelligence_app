import { notFound } from 'next/navigation'
import { getOccupation } from '@/lib/data'
import BackButton from '@/components/BackButton'
import ScoreCards from '@/components/occupations/ScoreCards'
import BreakdownCard from '@/components/occupations/BreakdownCard'
import { MonthlyShareChart } from '@/components/occupations/MonthlyShareChart'
import { capitalize, formatInt, formatScore } from '@/components/occupations/display'

// Fiche d'un métier (étape 9) : score général, 4 sous-scores, courbe mensuelle,
// provinces, secteurs et exemples d'intitulés. Toutes les données viennent de getOccupation.

const CARD = 'bg-white rounded-[24px] p-8 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const CARD_TITLE = 'text-[11px] uppercase font-black tracking-widest text-slate-500 border-b-[3px] border-[#257b57] pb-2 inline-block'
const BADGE = 'px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase rounded-[8px] shadow-sm border'

export default async function OccupationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const o = await getOccupation(code)
  if (!o) notFound()

  const overall = o.scores.overall_score

  return (
    <div className="w-full flex-1 flex flex-col pt-2 pb-20">
      <div className="flex items-center gap-4 mb-2 shrink-0">
        <BackButton />
      </div>

      <div className="space-y-8 flex-1">
        <header>
          <div className="flex items-center gap-3 mb-3">
            {overall === null ? (
              <span className={`${BADGE} bg-[#FFF8E1] border-amber-200 text-[#F57F17]`}>Non classé</span>
            ) : (
              <span className={`${BADGE} bg-white border-[#257b57]/30 text-[#257b57]`}>Score : {formatScore(overall)}</span>
            )}
            <span className={`${BADGE} bg-[#FAFBFC] border-[#F0F2F4] text-[#707478]`}>CNP {o.noc21_code}</span>
            <span className={`${BADGE} bg-[#FAFBFC] border-[#F0F2F4] text-[#707478]`}>FEER {o.teer}</span>
          </div>
          <h1 className="text-3xl font-black text-[#1A1C1E] tracking-tight">{o.noc21_name}</h1>
          <p className="text-[12px] text-slate-500 font-medium mt-2">
            {formatInt(o.scores.n_postings_12m)} offres uniques sur les 12 derniers mois,
            dont {formatInt(o.n_direct_postings)} publiées directement sur le Guichet-Emplois.
          </p>
        </header>

        {(o.scores.unranked_reason || o.note) && (
          <div className="bg-[#FFF8E1] border border-amber-200 rounded-[24px] p-6 space-y-2">
            {o.scores.unranked_reason && (
              <p className="text-sm text-[#1A1C1E]"><span className="font-black">Non classé. </span>{o.scores.unranked_reason}.</p>
            )}
            {o.note && <p className="text-sm text-[#1A1C1E]"><span className="font-black">À lire. </span>{o.note}</p>}
          </div>
        )}

        <ScoreCards occupation={o} />

        <div className={CARD}>
          <h3 className={`${CARD_TITLE} mb-2`}>Part du métier dans les offres, par mois</h3>
          <p className="text-[11px] text-slate-400 font-medium mb-6">
            Offres uniques du métier ÷ offres uniques du Canada. On suit une part, pas un volume :
            le nombre total d&apos;offres est divisé par 2 depuis 2025.
          </p>
          <div className="h-72">
            <MonthlyShareChart monthly={o.monthly} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8">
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
          <h3 className={`${CARD_TITLE} mb-5`}>Exemples d&apos;intitulés</h3>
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
