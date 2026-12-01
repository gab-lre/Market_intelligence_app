'use client';

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GroupShareMonthly } from '@/lib/data';
import { formatMonth, formatShare } from '@/components/occupations/display';

// Part mensuelle du groupe automatisable et du groupe témoin dans les offres uniques (tous flux).
export function GroupSharesChart({ data }: { data: GroupShareMonthly[] }) {
  const rows = data.map(d => ({
    month: d.month,
    automatable: d.automatable_share === null ? null : d.automatable_share * 100,
    control: d.control_share === null ? null : d.control_share * 100,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#E5E7EB" />
        <XAxis dataKey="month" tickFormatter={formatMonth} minTickGap={30} axisLine={false} tickLine={false}
          tick={{ fontSize: 10, fill: '#707478', fontWeight: 500 }} />
        <YAxis tickFormatter={v => `${v} %`} axisLine={false} tickLine={false} width={48}
          tick={{ fontSize: 10, fill: '#707478', fontWeight: 500 }} />
        <Tooltip
          labelFormatter={label => formatMonth(String(label))}
          formatter={value => formatShare(Number(value) / 100)}
          contentStyle={{
            backgroundColor: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '12px',
            fontWeight: 'bold', color: '#1A1C1E', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          }}
        />
        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
        <Line type="monotone" dataKey="automatable" name="Automatisables" stroke="#257b57" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="control" name="Témoin" stroke="#A0A4A8" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
