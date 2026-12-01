'use client';

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Overview } from '@/lib/data';

// La part des offres des 2 groupes, base 100 la première année : les métiers automatisables
// contre les métiers comparables peu automatisables (groupe témoin). Segments droits : 4 points
// annuels, une courbe lissée inventerait une forme entre les années.
export function IndexChart({ data }: { data: Overview['indexSeries'] }) {
  const rows = data.map(d => ({ ...d, year: String(d.year) }));
  const fmt = (v: unknown) => Number(v).toLocaleString('fr-CA', { maximumFractionDigits: 1 });
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#E5E7EB" />
        <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#707478', fontWeight: 600 }} dy={8} />
        <YAxis domain={[80, 120]} ticks={[80, 90, 100, 110, 120]} axisLine={false} tickLine={false}
          width={36} tick={{ fontSize: 10, fill: '#707478', fontWeight: 500 }} />
        <ReferenceLine y={100} stroke="#A0A4A8" strokeDasharray="4 4" />
        <Tooltip formatter={value => fmt(value)}
          contentStyle={{ backgroundColor: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '12px',
            fontWeight: 'bold', color: '#1A1C1E', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)' }} />
        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600, paddingTop: 8 }} />
        <Line type="linear" dataKey="automatable" name="Métiers automatisables" stroke="#257b57" strokeWidth={2.5}
          dot={{ r: 3.5, fill: '#257b57', strokeWidth: 0 }} />
        <Line type="linear" dataKey="control" name="Métiers comparables, peu automatisables" stroke="#94A3B8" strokeWidth={2.5}
          dot={{ r: 3.5, fill: '#94A3B8', strokeWidth: 0 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
