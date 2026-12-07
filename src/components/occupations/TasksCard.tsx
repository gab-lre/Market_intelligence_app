import type { ProfileTaskView } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import { BADGE, NOTE } from '@/components/tasks/display'

// « Tâches principales » de la fiche métier : ce que font concrètement les personnes du métier, en 2 à 6 tâches
// rédigées par IA à partir de la description officielle (occupation-profiles.json). Le badge marque
// une tâche répétitive : il n'est permis que si la règle des tâches en repère une dans ses sources.

export default function TasksCard({ tasks }: { tasks: ProfileTaskView[] }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Tâches principales" subtitle="Ce que font concrètement les personnes qui exercent ce métier." className="mb-5" />
      <ul className="grid grid-cols-2 gap-2">
        {tasks.map(t => (
          <li key={t.name} className="rounded-xl bg-[#FAFBFC] border border-[#F0F2F4] p-4 flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-[14px] font-bold text-[#1A1C1E] leading-snug">{t.name}</h3>
              {t.automatable && <span className={`${BADGE} bg-[#E6F4EA] text-[#257b57]`}>Automatisable</span>}
            </div>
            <p className="text-[13px] text-[#4A4E52] leading-relaxed">{t.description}</p>
          </li>
        ))}
      </ul>
      <p className={`${NOTE} mt-4`}>
        D&apos;après la description officielle du métier (OaSIS), reformulée par IA. «&nbsp;Automatisable&nbsp;»&nbsp;: une
        tâche répétitive.
      </p>
    </div>
  )
}
