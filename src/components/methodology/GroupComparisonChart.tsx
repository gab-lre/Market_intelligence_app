'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GroupComparison } from '@/lib/data';
import { formatShare } from '@/components/occupations/display';

// Part du groupe automatisable et du groupe témoin dans les offres du Canada, par année.
export function GroupComparisonChart({ series }: { series: GroupComparison['series'] }) {
  const data = series.map(s => ({
    year: String(s.year),
    automatable: s.automatable === null ? null : s.automatable * 100,
    control: s.control === null ? null : s.control * 100,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barGap={4}>
        <CartesianGrid vertical={false} stroke="#E5E7EB" />
        <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#707478', fontWeight: 600 }} />
        <YAxis
          tickFormatter={v => `${v} %`} axisLine={false} tickLine={false}
          tick={{ fontSize: 11, fill: '#707478', fontWeight: 500 }} width={45}
        />
        <Tooltip
          formatter={value => formatShare(Number(value) / 100)}
          contentStyle={{
            backgroundColor: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '12px',
            fontWeight: 'bold', color: '#1A1C1E', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          }}
        />
        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
        <Bar dataKey="automatable" name="Groupe automatisable" fill="#257b57" radius={[6, 6, 0, 0]} />
        <Bar dataKey="control" name="Groupe témoin" fill="#A0A4A8" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
