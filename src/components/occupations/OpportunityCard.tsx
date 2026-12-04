import { NO_SOLUTION, SOLUTION_CAVEAT, type OccupationDetail } from '@/lib/data'
import CardTitle from '@/components/CardTitle'

// La fiche opportunité (V2 « du signal à l'action ») : 4 questions, en tête de la fiche métier.
// Tout le texte vient de src/lib/data/opportunity.ts ; la carte ne fait que l'afficher.

type Opportunity = NonNullable<OccupationDetail['opportunity']>

const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
const NOTE = 'text-[11px] text-[#707478] leading-relaxed'

function Question({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3">
      <span className="shrink-0 w-5 h-5 rounded-full bg-[#E6F4EA] text-[#257b57] text-[11px] font-black flex items-center justify-center mt-0.5">
        {number}
      </span>
      <div className="min-w-0 flex flex-col gap-1.5">
        <h3 className="text-[13px] font-black text-[#1A1C1E]">{title}</h3>
        {children}
      </div>
    </section>
  )
}

export default function OpportunityCard({ opportunity: o }: { opportunity: Opportunity }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Opportunité" subtitle="Du signal à l'action, en 4 questions." className="mb-5" />
      <div className="grid grid-cols-2 gap-x-10 gap-y-6">
        <Question number={1} title="Pourquoi ce signal ?">
          <p className={TEXT}>{o.why}</p>
        </Question>

        <Question number={2} title="Où ?">
          <p className={TEXT}><span className="font-bold">Famille&nbsp;:</span> {o.family}</p>
          <p className={TEXT}><span className="font-bold">Secteurs&nbsp;:</span> {o.sectors}</p>
        </Question>

        <Question number={3} title="Quelles tâches ?">
          {o.tasks.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {o.tasks.map(t => (
                <li key={t.text} className={TEXT}>
                  <span className="mr-1.5 px-1.5 py-0.5 rounded-md bg-[#F4F6F8] text-[10px] font-bold text-[#707478] whitespace-nowrap">{t.label}</span>
                  {t.text}
                </li>
              ))}
            </ul>
          )}
          {o.tasksNote && <p className={NOTE}>{o.tasksNote}</p>}
          {o.tasks.length > 0 && (
            <p className={NOTE}>Tâches répétitives repérées dans la description officielle du métier (OaSIS 2025, EDSC).</p>
          )}
        </Question>

        <Question number={4} title="Qu'en faire ?">
          <p className={TEXT}>{o.solution ? o.solution.text : NO_SOLUTION}</p>
          {o.solution && <p className={NOTE}>{SOLUTION_CAVEAT}</p>}
        </Question>
      </div>
    </div>
  )
}
