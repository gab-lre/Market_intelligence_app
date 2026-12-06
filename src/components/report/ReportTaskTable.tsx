import Link from 'next/link'
import type { ReportTaskRow } from '@/lib/data'
import { changeColor, formatChange, formatInt } from '@/components/occupations/display'
import { BADGE, SIGNAL_BADGE, SIGNAL_LABEL } from '@/components/tasks/display'

// Le tableau des 10 tâches du rapport : les chiffres viennent de src/lib/data/tasks-report.ts ;
// le nom d'une tâche ouvre sa ligne sur la page Tâches.

const TH = 'py-2.5 px-3 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8]'
const TD = 'py-2.5 px-3 text-[12px] text-[#4A4E52]'

export default function ReportTaskTable({ rows }: { rows: ReportTaskRow[] }) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-[#F0F2F4]">
          <th className={`${TH} text-right`}>#</th>
          <th className={TH}>Tâche</th>
          <th className={`${TH} text-right`}>Demande, 12 mois</th>
          <th className={`${TH} text-right`}>Métiers</th>
          <th className={TH}>Signal</th>
          <th className={`${TH} text-right`}>Tendance, 1 an</th>
          <th className={TH}>Premier domaine</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.type} className="border-b border-[#F4F6F8] last:border-b-0 print:break-inside-avoid">
            <td className={`${TD} text-right font-black text-[#A0A4A8]`}>{r.rank}</td>
            <td className={`${TD} font-bold text-[#1A1C1E]`}>
              <Link href={`/taches#${r.type}`} className="hover:text-[#257b57] hover:underline">{r.label}</Link>
            </td>
            <td className={`${TD} text-right tabular-nums`}>{formatInt(r.demand)} offres</td>
            <td className={`${TD} text-right tabular-nums`}>{r.nOccupations}</td>
            <td className={TD}><span className={`${BADGE} ${SIGNAL_BADGE[r.signal]}`}>{SIGNAL_LABEL[r.signal]}</span></td>
            <td className={`${TD} text-right font-bold tabular-nums ${changeColor(r.trendPct)}`}>{formatChange(r.trendPct)}</td>
            <td className={TD}>{r.domain}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
