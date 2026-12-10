'use client';

import { useRouter } from 'next/navigation';
import {
  CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { Overview } from '@/lib/data';
import { formatChange, formatInt } from '@/components/occupations/display';

// Question 1 du tableau de bord : chaque point est un métier, ses offres sur 12 mois (x, échelle
// logarithmique : les gros métiers n'écrasent pas les autres) et l'évolution de sa part sur un an (y).
// La ligne pointillée verticale est la médiane des offres. Un clic sur un point ouvre la fiche du
// métier. Aucun contour au focus (le clic sur un point en montrait un, juste avant de changer de page).

const GREEN = '#257b57';
const BRICK = '#A8584F';
const GREY = '#A0A4A8';
const TICK = { fontSize: 11, fill: '#707478', fontWeight: 500 };

type Point = Overview['demand']['points'][number];

// Les graduations de l'axe logarithmique : 1, 2 et 5 fois les puissances de 10, dans l'étendue des offres.
function logTicks(min: number, max: number): number[] {
  const ticks: number[] = [];
  for (let p = 10 ** Math.floor(Math.log10(min)); p <= max; p *= 10) {
    for (const m of [1, 2, 5]) if (p * m >= min && p * m <= max) ticks.push(p * m);
  }
  return ticks;
}

function PointTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="bg-white rounded-2xl px-3 py-2 border border-[#E6E9EC] shadow-[0_2px_8px_rgba(0,0,0,0.06)] max-w-[260px]">
      <p className="text-[12px] font-bold text-[#1A1C1E] leading-snug">{p.name}</p>
      <p className="text-[11px] text-[#707478] font-medium mt-0.5">
        {formatInt(p.postings)} offres sur 12 mois · {formatChange(p.changePct)} sur 1 an
      </p>
    </div>
  );
}

export function DemandChart({ data }: { data: Overview['demand'] }) {
  const router = useRouter();
  const { points, medianPostings } = data;
  if (points.length === 0) return null;
  const postings = points.map(p => p.postings);
  const min = Math.min(...postings) / 1.3;
  const max = Math.max(...postings) * 1.3;

  return (
    <ResponsiveContainer width="100%" height="100%" className="[&_*]:outline-none">
      <ScatterChart accessibilityLayer={false} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#F0F2F4" />
        <XAxis type="number" dataKey="postings" scale="log" domain={[min, max]} ticks={logTicks(min, max)}
          tickFormatter={v => formatInt(Number(v))} axisLine={false} tickLine={false} tick={TICK} height={40}
          label={{ value: 'Offres sur 12 mois', position: 'insideBottom', offset: 0, fontSize: 11, fill: '#707478' }} />
        <YAxis type="number" dataKey="changePct" tickFormatter={v => formatChange(Number(v))}
          axisLine={false} tickLine={false} width={56} tick={TICK}
          label={{ value: 'Évolution sur 1 an', angle: -90, position: 'insideLeft', offset: 10, fontSize: 11, fill: '#707478', style: { textAnchor: 'middle' } }} />
        <ReferenceLine y={0} stroke={GREY} />
        {medianPostings !== null && <ReferenceLine x={medianPostings} stroke={GREY} strokeDasharray="4 4" />}
        <Tooltip content={<PointTooltip />} cursor={false} />
        <Scatter data={points} cursor="pointer" isAnimationActive={false}
          onClick={item => { const code = (item as { payload?: Point }).payload?.code; if (code) router.push(`/occupations/${code}`); }}>
          {points.map(p => <Cell key={p.code} fill={Math.round(p.changePct) === 0 ? GREY : p.changePct > 0 ? GREEN : BRICK} fillOpacity={0.8} />)}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}
