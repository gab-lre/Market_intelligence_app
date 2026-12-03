import type { InsightsReport } from '@/lib/data'
import { formatMonth, formatShare } from '@/components/occupations/display'

// Les 2 petits graphiques du rapport, en SVG dessiné sur le serveur (pas de Recharts) :
// ils s'impriment à taille fixe, sans JavaScript. Aucun calcul de donnée ici, seulement
// la conversion des valeurs en coordonnées.
const WIDTH = 320
const HEIGHT = 150
const DOWN = '#A8584F'   // la baisse, comme dans toute l'app (display.ts)
const NEUTRAL = '#9CA3AF'
const AXIS = '#B0B4B8'
const LABEL = { fontSize: 10, fill: '#707478' }

/** Une échelle linéaire : une valeur de [min, max] → une coordonnée de [from, to]. */
const scale = (min: number, max: number, from: number, to: number) =>
  (value: number) => from + ((value - min) / (max - min || 1)) * (to - from)

/** La part des 2 groupes en base 100 (1re année = 100). */
export function YearlyIndexChart({ data }: { data: InsightsReport['chartData']['yearlyIndex'] }) {
  const values = data.flatMap(d => [d.automatable, d.control])
  const y = scale(Math.min(...values) - 4, Math.max(...values) + 4, HEIGHT - 22, 10)
  const x = scale(0, data.length - 1, 12, WIDTH - 112)
  const line = (key: 'automatable' | 'control') => data.map((d, i) => `${x(i)},${y(d[key])}`).join(' ')
  const last = data[data.length - 1]
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-auto" role="img"
      aria-label="Part des offres des 2 groupes, en base 100">
      <line x1={x(0)} x2={x(data.length - 1)} y1={y(100)} y2={y(100)} stroke={AXIS} strokeDasharray="3 3" />
      {([['control', NEUTRAL, 'Comparaison'], ['automatable', DOWN, 'Automatisables']] as const).map(([key, color, label]) => (
        <g key={key}>
          <polyline points={line(key)} fill="none" stroke={color} strokeWidth={2} />
          {data.map((d, i) => <circle key={d.year} cx={x(i)} cy={y(d[key])} r={2.5} fill={color} />)}
          <text x={x(data.length - 1) + 8} y={y(last[key]) + 3.5} fontSize={10} fontWeight={700} fill={color}>
            {label} {last[key]}
          </text>
        </g>
      ))}
      {data.map((d, i) => <text key={d.year} x={x(i)} y={HEIGHT - 6} textAnchor="middle" {...LABEL}>{d.year}</text>)}
    </svg>
  )
}

/** La part mensuelle des automatisables (toutes offres) ; le mois anormal est un point gris isolé. */
export function MonthlyShareChart({ data }: { data: InsightsReport['chartData']['monthly'] }) {
  const values = data.map(d => d.share)
  const y = scale(Math.min(...values) - 0.01, Math.max(...values) + 0.01, HEIGHT - 22, 14)
  const x = scale(0, data.length - 1, 12, WIDTH - 40)
  const kept = data.map((d, i) => ({ ...d, i })).filter(d => !d.isAnomaly)
  const first = kept[0]
  const last = kept[kept.length - 1]
  const ticks = data.map((d, i) => ({ ...d, i })).filter((d, i) => i === 0 || d.month.endsWith('-01') || i === data.length - 1)
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-auto" role="img"
      aria-label="Part mensuelle des offres des métiers automatisables">
      <polyline points={kept.map(d => `${x(d.i)},${y(d.share)}`).join(' ')} fill="none" stroke={DOWN} strokeWidth={2} />
      {data.map((d, i) => d.isAnomaly
        ? <circle key={d.month} cx={x(i)} cy={y(d.share)} r={3} fill="white" stroke={NEUTRAL} strokeWidth={1.5} />
        : null)}
      {[first, last].map((d, k) => (
        <text key={d.month} x={x(d.i)} y={y(d.share) - 7} textAnchor={k === 0 ? 'start' : 'end'} fontSize={10} fontWeight={700} fill={DOWN}>
          {formatShare(d.share)}
        </text>
      ))}
      {ticks.map((d, k) => (
        <text key={d.month} x={x(d.i)} y={HEIGHT - 6} {...LABEL}
          textAnchor={k === 0 ? 'start' : k === ticks.length - 1 ? 'end' : 'middle'}>{formatMonth(d.month)}</text>
      ))}
    </svg>
  )
}
