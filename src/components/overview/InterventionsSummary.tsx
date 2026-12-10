import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Overview } from '@/lib/data'
import type { Approach } from '@/lib/data'
import { APPROACH_LABEL, BADGE } from '@/components/tasks/display'

// Les approches au pluriel, pour la ligne des comptes (« 57 outils existants »).
const APPROACH_PLURAL: Record<Approach, string> = {
  outil: 'outils existants',
  processus: 'automatisations de processus',
  assistant: 'assistants IA',
}

// Question 3 du tableau de bord : les interventions des fiches, comptées par approche, et un exemple
// (la 1re intervention du métier le mieux classé qui a une fiche, summarizeInterventions).
export default function InterventionsSummary({ data }: { data: Overview['interventions'] }) {
  const ex = data.example
  return (
    <div className="flex flex-col h-full gap-2">
      <p className="text-[11px] text-[#707478] font-medium">
        {data.byApproach.map((a, n) => (
          <span key={a.approach}>
            {n > 0 && ' · '}<span className="font-black text-[#1A1C1E]">{a.count}</span> {APPROACH_PLURAL[a.approach]}
          </span>
        ))}
      </p>
      {ex && (
        <div className="flex-1 min-h-0 flex flex-col">
          <p className="text-[10px] font-bold text-[#A0A4A8]">Exemple&nbsp;: {ex.name}</p>
          <p className="mt-1 flex items-center gap-2">
            <span className="text-[12px] font-bold text-[#1A1C1E] leading-snug">{ex.title}</span>
            <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[ex.approach]}</span>
          </p>
          <p className="text-[11px] text-[#707478] font-medium mt-1 leading-snug line-clamp-2">{ex.how}</p>
          <p className="text-[11px] text-[#707478] font-medium mt-1 leading-snug line-clamp-1">
            <span className="font-bold text-[#1A1C1E]">Reste humain&nbsp;:</span> {ex.human}
          </p>
          <Link href={`/occupations/${ex.code}`} className="mt-auto pt-2 text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1">
            Voir la fiche <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      )}
    </div>
  )
}
