import { ArrowRight, ChevronDown, TrendingDown, TrendingUp } from 'lucide-react'
import { trendDirection, type TaskSummary } from '@/lib/data'
import { changeColor, formatChange, formatInt, formatShare } from '@/components/occupations/display'
import TaskDetail from './TaskDetail'
import { BADGE, SIGNAL_BADGE, SIGNAL_LABEL } from './display'

// Une ligne du classement : un type de tâche, qui se déplie (<details>, sans JavaScript).
// L'ancre (#saisie, #documents…) permet d'y mener depuis le tableau de bord ou le rapport.

// Sous 1024 px, une ligne tient sur 3 rangs : le rang et le nom, puis la demande, le signal et la
// tendance, puis les domaines. Au-delà, une seule rangée de 7 colonnes (l'en-tête suit ROW_COLS).
export const ROW_COLS = 'grid-cols-[22px_minmax(0,1fr)_16px] gap-x-3 gap-y-2 items-start lg:grid-cols-[28px_minmax(0,1.5fr)_130px_90px_110px_minmax(0,1.3fr)_20px] lg:items-center lg:gap-4'
const DESKTOP_CELL = 'lg:col-start-auto lg:row-start-auto'

const TREND_ICON = { hausse: TrendingUp, stable: ArrowRight, recul: TrendingDown }

export default function TaskRow({ task }: { task: TaskSummary }) {
  const direction = trendDirection(task.trendPct)
  const Icon = direction ? TREND_ICON[direction] : null
  return (
    <details id={task.type} className="group scroll-mt-4 border-t border-[#F0F2F4] first:border-t-0">
      <summary className={`grid ${ROW_COLS} px-2 sm:px-4 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-xl hover:bg-[#FAFBFC]`}>
        <span className={`col-start-1 row-start-1 ${DESKTOP_CELL} text-[13px] font-bold text-[#707478] text-right`}>{task.rank}</span>
        <span className={`col-start-2 row-start-1 ${DESKTOP_CELL} min-w-0`}>
          <span className="block text-[14px] font-bold text-[#1A1C1E] leading-tight">{task.label}</span>
          <span className="block lg:truncate text-[11px] text-[#707478] mt-0.5">{task.summary}</span>
        </span>
        <span className={`col-start-2 row-start-2 ${DESKTOP_CELL} flex flex-wrap items-center gap-x-4 gap-y-1 lg:contents`}>
        <span>
          <span className="block text-[13px] font-bold text-[#1A1C1E]">{formatInt(task.demand)} offres</span>
          <span className="block text-[11px] text-[#707478]">{task.nOccupations} métiers</span>
        </span>
        <span><span className={`${BADGE} ${SIGNAL_BADGE[task.signal]}`}>{SIGNAL_LABEL[task.signal]}</span></span>
        <span className={`flex items-center gap-1.5 text-[13px] font-bold ${changeColor(task.trendPct)}`}>
          {Icon && <Icon className="w-4 h-4" aria-hidden />}
          {formatChange(task.trendPct)}
        </span>
        </span>
        <span className={`col-start-2 row-start-3 ${DESKTOP_CELL} min-w-0 text-[11px] text-[#4A4E52] leading-snug`}>
          {task.domains.slice(0, 2).map(d => (
            <span key={d.label} className="block">
              {d.label}{' '}<span className="whitespace-nowrap">({formatShare(d.share, 0)})</span>
            </span>
          ))}
        </span>
        <ChevronDown className={`col-start-3 row-start-1 ${DESKTOP_CELL} mt-0.5 lg:mt-0 w-4 h-4 text-[#707478] transition-transform group-open:rotate-180`} aria-hidden />
      </summary>
      <TaskDetail task={task} />
    </details>
  )
}
