import type { ProfileInterventionView } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import { APPROACH_LABEL, BADGE, NOTE, TEXT } from '@/components/tasks/display'

// « Comment intervenir » de la fiche métier : au plus 3 pistes rédigées par IA, chacune sur une tâche
// automatisable différente (occupation-profiles.json). Aucune si le métier n'a pas de tâche répétitive.

export default function InterventionsCard({ interventions }: { interventions: ProfileInterventionView[] }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Comment intervenir" subtitle="Au plus 3 pistes, chacune sur une tâche automatisable." className="mb-5" />
      {interventions.length === 0 ? (
        <p className={TEXT}>OaSIS décrit surtout des tâches de jugement pour ce métier&nbsp;: pas d&apos;intervention proposée.</p>
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-2">
            {interventions.map(i => (
              <li key={i.title} className="rounded-xl bg-[#F7FBF8] p-4 flex flex-col items-start gap-2">
                <h3 className="text-[14px] font-bold text-[#1A1C1E] leading-snug">{i.title}</h3>
                <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>{APPROACH_LABEL[i.approach]}</span>
                <p className={NOTE}>Tâche&nbsp;: <span className="font-bold text-[#1A1C1E]">{i.taskName}</span></p>
                <p className={TEXT}>{i.how}</p>
                <p className={NOTE}><span className="font-bold text-[#1A1C1E]">Reste humain&nbsp;:</span> {i.human}</p>
              </li>
            ))}
          </ul>
          <p className={`${NOTE} mt-4`}>
            Proposé par IA&nbsp;: un point de départ à valider avec l&apos;entreprise (volumes, coûts, outils en place).
          </p>
        </>
      )}
    </div>
  )
}
