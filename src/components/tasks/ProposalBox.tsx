import type { TaskProposal } from '@/lib/data'
import { APPROACH_LABEL, AUTOMATABLE_LABEL, BADGE, NOTE } from './display'

// Une proposition rédigée par IA pour un couple tâche × métier (task-proposals.json) : l'approche,
// l'application visée, la phrase, l'estimation d'automatisabilité et ce qui reste humain.
// Sur la page Tâches (ProposalBlock) et sur la fiche métier (OpportunityCard, avec un titre).

export default function ProposalBox({ proposal: p, children }: { proposal: TaskProposal; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-[#F7FBF8] p-3 flex flex-col gap-1.5 print:break-inside-avoid">
      {children}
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
  )
}
