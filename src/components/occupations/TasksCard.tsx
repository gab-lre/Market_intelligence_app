import Link from 'next/link'
import type { ProfileTaskView } from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import { BADGE, NOTE, TEXT } from '@/components/tasks/display'

// « Tâches automatisables » de la fiche métier : seulement les tâches répétitives, rédigées par IA à
// partir de la description officielle (occupation-profiles.json). Chacune a le type que la règle donne
// à sa 1re source OaSIS typée, lié à sa ligne de la page Tâches ; elles sont triées par type.

export default function TasksCard({ tasks }: { tasks: ProfileTaskView[] }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <CardTitle title="Tâches automatisables" subtitle="Les tâches répétitives du métier, classées par type." className="mb-5" />
      {tasks.length === 0 ? (
        <p className={TEXT}>OaSIS décrit surtout des tâches de jugement pour ce métier&nbsp;: aucune tâche automatisable.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {tasks.map(t => (
            <li key={t.name} className="rounded-xl bg-[#FAFBFC] border border-[#F0F2F4] p-4 flex flex-col items-start gap-2">
              <Link href={`/taches#${t.type}`} className={`${BADGE} bg-[#E6F4EA] text-[#257b57] hover:underline`}>
                {t.typeLabel}
              </Link>
              <h3 className="text-[15px] font-bold text-[#1A1C1E] leading-snug">{t.name}</h3>
              <p className="text-[13px] text-[#4A4E52] leading-relaxed">{t.description}</p>
            </li>
          ))}
        </ul>
      )}
      <p className={`${NOTE} mt-4`}>D&apos;après la description officielle du métier (OaSIS).</p>
    </div>
  )
}
