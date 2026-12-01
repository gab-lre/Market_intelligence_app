'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { OccupationMonth } from '@/lib/data';
import { formatInt, formatMonth } from './display';

// La courbe de la fiche : la PART mensuelle du métier dans les offres uniques du Canada.
// Pas le volume brut : il est divisé par 2 depuis 2025 pour tous les métiers (docs/projet.md).
export function MonthlyShareChart({ monthly }: { monthly: OccupationMonth[] }) {
  const data = monthly.map(m => ({
    month: m.month,
    share: m.share_unique === null ? null : m.share_unique * 100, // en %, pour l'axe
    n: m.n_postings_unique,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorShare" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#257b57" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#E5E7EB" />
        <XAxis
          dataKey="month" tickFormatter={formatMonth} minTickGap={40}
          axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#707478', fontWeight: 500 }} dy={10}
        />
        <YAxis
          tickFormatter={v => `${Number(v).toLocaleString('fr-CA', { maximumFractionDigits: 2 })} %`}
          axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#707478', fontWeight: 500 }} width={55}
        />
        <Tooltip
          labelFormatter={label => formatMonth(String(label))}
          formatter={(value, _name, item) => [
            `${Number(value).toLocaleString('fr-CA', { maximumFractionDigits: 3 })} % (${formatInt(item.payload.n)} offres)`,
            'Part des offres',
          ]}
          contentStyle={{
            backgroundColor: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '12px',
            fontWeight: 'bold', color: '#1A1C1E', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          }}
        />
        <Area
          type="monotone" dataKey="share" stroke="#257b57" strokeWidth={2} fillOpacity={1}
          fill="url(#colorShare)" activeDot={{ r: 5, fill: '#257b57', stroke: '#ffffff', strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
