import type { ProfileInterventionView } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import { APPROACH_LABEL, BADGE, NOTE, TEXT } from '@/components/tasks/display'

// « Interventions possibles » de la fiche métier : au plus 3 pistes rédigées par IA, chacune sur une
// tâche automatisable différente (occupation-profiles.json). La page ne l'affiche pas sans intervention.

// La grille s'ajuste au nombre de pistes : toute la largeur pour 1, la moitié pour 2, un tiers pour 3
const COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-1 md:grid-cols-2', 3: 'grid-cols-1 md:grid-cols-3' }

export default function InterventionsCard({ interventions }: { interventions: ProfileInterventionView[] }) {
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC]">
      <CardTitle title="Interventions possibles" subtitle="Comment automatiser une partie de ces tâches." className="mb-5" />
      <ul className={`grid gap-x-8 gap-y-5 ${COLUMNS[interventions.length] ?? 'grid-cols-1 md:grid-cols-3'}`}>
        {interventions.map(i => (
          <li key={i.title} className="border-t border-[#F0F2F4] pt-4 flex flex-col items-start gap-2">
            <h3 className="text-[14px] font-bold text-[#1A1C1E] leading-snug">{i.title}</h3>
            <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[i.approach]}</span>
            <p className={NOTE}>Tâche&nbsp;: <span className="font-bold text-[#1A1C1E]">{i.taskName}</span></p>
            <p className={TEXT}>{i.how}</p>
            <p className={NOTE}><span className="font-bold text-[#1A1C1E]">Reste humain&nbsp;:</span> {i.human}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
