import Link from 'next/link'
import { formatDuty, trendDirection, type TaskOccupation } from '@/lib/data'
import { changeColor, formatChange, formatInt } from '@/components/occupations/display'
import { APPROACH_LABEL, AUTOMATABLE_LABEL, BADGE, NOTE } from './display'

// Un métier retenu dans une tâche : ses tâches OaSIS telles quelles, puis la proposition
// rédigée par IA (task-proposals.json). La proposition est une piste, pas une recommandation.

export default function ProposalBlock({ occupation: o }: { occupation: TaskOccupation }) {
  const p = o.proposal
  return (
    <article className="rounded-2xl border border-[#F0F2F4] p-4 flex flex-col gap-2.5 print:break-inside-avoid">
      <header className="flex items-baseline justify-between gap-3">
        <Link href={`/occupations/${o.code}`} className="min-w-0 text-[13px] font-black text-[#1A1C1E] hover:underline">
          {o.name}
        </Link>
        <span className="shrink-0 text-[11px] text-[#707478] whitespace-nowrap">
          {formatInt(o.n12m)} offres
          {trendDirection(o.changePct) && (
            <>{' · '}<span className={`font-bold ${changeColor(o.changePct)}`}>{formatChange(o.changePct)}</span></>
          )}
        </span>
      </header>

      <ul className="flex flex-col gap-1">
        {o.duties.map(duty => (
          <li key={duty} title={formatDuty(duty)} className="text-[12px] text-[#4A4E52] leading-snug line-clamp-2">
            « {formatDuty(duty)} »
          </li>
        ))}
      </ul>

      {p ? (
        <div className="rounded-xl bg-[#F7FBF8] p-3 flex flex-col gap-1.5">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[p.approach]}</span>
            <span className={`${BADGE} bg-white text-[#4A4E52] border border-[#E4E7EA]`}>{p.application}</span>
          </p>
          <p className="text-[13px] font-bold text-[#1A1C1E] leading-snug">{p.proposal}</p>
          <p className={NOTE}>
            <span className="font-bold text-[#1A1C1E]">{AUTOMATABLE_LABEL[p.automatable]}</span>
            {' · '}estimation IA
          </p>
          <p className={NOTE}><span className="font-bold">Reste humain&nbsp;:</span> {p.human}</p>
        </div>
      ) : (
        <p className={NOTE}>Proposition à venir&nbsp;: ce métier vient de ressortir dans cette tâche.</p>
      )}
    </article>
  )
}
