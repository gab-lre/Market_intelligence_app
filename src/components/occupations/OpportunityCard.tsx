import Link from 'next/link'
import type { OccupationDetail } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import ProposalBox from '@/components/tasks/ProposalBox'
import { TASK_LABEL, changeColor, formatChange, formatInt } from './display'

// La carte Opportunité (refonte « Tâches ») : 4 questions, en tête de la fiche métier. Quelles
// tâches ? Le signal est-il fort ? Où ? Pour quelle application ? Tout le texte vient de
// src/lib/data/fiche-opportunity.ts ; les propositions sont celles de la page Tâches.

type Opportunity = NonNullable<OccupationDetail['opportunity']>

const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
const NOTE = 'text-[11px] text-[#707478] leading-relaxed'

function Question({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3">
      <span className="shrink-0 w-5 h-5 rounded-full bg-[#E6F4EA] text-[#257b57] text-[11px] font-black flex items-center justify-center mt-0.5">
        {number}
      </span>
      <div className="min-w-0 flex-1 flex flex-col gap-1.5">
        <h3 className="text-[13px] font-black text-[#1A1C1E]">{title}</h3>
        {children}
      </div>
    </section>
  )
}

export default function OpportunityCard({ opportunity: o }: { opportunity: Opportunity }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Opportunité" subtitle="Les tâches automatisables du métier, la force du signal, où, et pour quelle application." className="mb-5" />
      <div className="grid grid-cols-2 gap-x-10 gap-y-6">
        <Question number={1} title="Quelles tâches ?">
          {o.taskGroups.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {o.taskGroups.map(g => (
                <li key={g.type} className="flex flex-col items-start gap-1">
                  <Link href={`/taches#${g.type}`} className={`${TASK_LABEL} hover:text-[#257b57]`}>{g.label}</Link>
                  {g.texts.map(text => <p key={text} className={TEXT}>{text}</p>)}
                </li>
              ))}
            </ul>
          )}
          {o.tasksNote && <p className={NOTE}>{o.tasksNote}</p>}
          {o.taskGroups.length > 0 && (
            <p className={NOTE}>
              Tâches répétitives repérées dans la description officielle du métier (OaSIS 2025, EDSC). Un type mène
              à sa place dans le classement des tâches.
            </p>
          )}
        </Question>

        <div className="flex flex-col gap-6">
          <Question number={2} title="Le signal est-il fort ?">
            <p className={TEXT}>
              <span className="font-bold">{formatInt(o.n12m)} offres</span> sur 12 mois
              {o.changePct !== null && (
                <>
                  {' · '}sa part des offres&nbsp;:{' '}
                  <span className={`font-bold ${changeColor(o.changePct)}`}>{formatChange(o.changePct)}</span> sur un an
                </>
              )}
            </p>
            {o.why && <p className={TEXT}>{o.why}</p>}
          </Question>

          <Question number={3} title="Où ?">
            <p className={TEXT}><span className="font-bold">Domaine&nbsp;:</span> {o.family}</p>
            <p className={TEXT}><span className="font-bold">Secteurs&nbsp;:</span> {o.sectors}</p>
          </Question>
        </div>

        <div className="col-span-2">
          <Question number={4} title="Pour quelle application ?">
            {o.proposals.length > 0 ? (
              <>
                <p className={NOTE}>
                  Propositions rédigées par IA (Claude) à partir des tâches OaSIS, les mêmes que sur la page Tâches&nbsp;:
                  des pistes à valider avec l&apos;employeur (volumes, coûts, outils en place), pas des recommandations.
                </p>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {o.proposals.map(p => (
                    <ProposalBox key={p.type} proposal={p.proposal}>
                      <Link href={`/taches#${p.type}`} className="text-[12px] font-black text-[#1A1C1E] hover:underline">
                        {p.label}
                      </Link>
                    </ProposalBox>
                  ))}
                </div>
              </>
            ) : (
              <p className={TEXT}>{o.proposalNote}</p>
            )}
          </Question>
        </div>
      </div>
    </div>
  )
}
