import type { InsightsReport } from '@/lib/data'
import { DOWN, UP } from '@/components/occupations/display'

// Les repères par famille : un tableau de faits, sans consigne (où sont les offres, sous quel
// intitulé, à quel salaire affiché). Les valeurs arrivent déjà formatées de src/lib/data.
const HEAD = 'text-left text-[10px] font-black tracking-widest uppercase text-[#B0B4B8] pb-2 pr-4'
const CELL = 'py-2.5 pr-4 align-top border-t border-[#F0F2F4]'

export default function ReportReperes({ rows }: { rows: InsightsReport['reperes'] }) {
  return (
    <table className="w-full text-[12px] text-[#1A1C1E]">
      <thead>
        <tr>
          <th className={HEAD}>Famille</th>
          <th className={`${HEAD} text-right`}>Offres (12 mois)</th>
          <th className={`${HEAD} text-right`}>Sur 1 an</th>
          <th className={HEAD}>Provinces</th>
          <th className={HEAD}>Intitulés les plus fréquents</th>
          <th className={`${HEAD} text-right pr-0`}>Salaire médian affiché</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.label} className="print:break-inside-avoid">
            <td className={`${CELL} font-bold w-[22%]`}>{row.label}</td>
            <td className={`${CELL} text-right tabular-nums`}>{row.postings}</td>
            <td className={`${CELL} text-right tabular-nums font-bold ${row.change.startsWith('−') ? DOWN.text : UP.text}`}>{row.change}</td>
            <td className={`${CELL} text-[#707478]`}>{row.provinces}</td>
            <td className={`${CELL} text-[#707478]`}>{row.titles}</td>
            <td className={`${CELL} text-right tabular-nums pr-0`}>{row.wage}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
