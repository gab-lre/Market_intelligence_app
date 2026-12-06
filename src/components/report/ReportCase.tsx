import Link from 'next/link'
import type { ReportCase as Case } from '@/lib/data'
import { TASK_LABEL, formatScore } from '@/components/occupations/display'

// Un cas du rapport : un métier, son « pourquoi », ses tâches répétitives et sa piste. Le texte
// vient de src/lib/data/opportunities-report.ts ; le nom ouvre la fiche du métier. Une tâche
// tient en 2 lignes au plus (certaines font 8 lignes) : le texte entier est au survol et sur la fiche.
const TEXT = 'text-[12px] text-[#1A1C1E] leading-relaxed'

export default function ReportCase({ item }: { item: Case }) {
  return (
    <article className="rounded-[16px] border border-[#F0F2F4] p-4 flex flex-col gap-2.5 print:break-inside-avoid">
      <div className="flex items-baseline justify-between gap-3">
        <Link href={`/occupations/${item.code}`} className="text-[13px] font-black text-[#1A1C1E] hover:text-[#257b57] hover:underline">
          {item.name}
        </Link>
        <span className="shrink-0 text-[11px] font-bold text-[#257b57] tabular-nums">Score&nbsp;: {formatScore(item.score)}</span>
      </div>
      <p className="text-[12px] text-[#707478] leading-relaxed">{item.why}</p>
      <ul className="flex flex-col gap-1.5">
        {item.tasks.map(t => (
          <li key={t.text} title={t.text} className={`${TEXT} line-clamp-2`}>
            <span className={TASK_LABEL}>{t.label}</span>
            {t.text}
          </li>
        ))}
      </ul>
      <p className={`${TEXT} font-bold text-[#257b57]`}>{item.solution}</p>
    </article>
  )
}
