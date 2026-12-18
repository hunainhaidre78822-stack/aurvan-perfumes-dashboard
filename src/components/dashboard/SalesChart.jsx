import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyBlock } from '../common/StateBlocks';
import { formatCurrency } from '../../utils/format';

function compactCurrency(value) {
  const num = Number(value || 0);
  if (num >= 1000000) return `Rs ${(num / 1000000).toFixed(1)}m`;
  if (num >= 1000) return `Rs ${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k`;
  return `Rs ${num}`;
}

function SalesTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white px-3.5 py-2.5 shadow-xl">
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">{label}</p>
      <p className="mt-1 font-display text-[22px] font-semibold leading-none text-[var(--ink)]">{formatCurrency(point.revenue)}</p>
      <p className="mt-1 text-[11px] text-[var(--muted)]">{point.orders} {point.orders === 1 ? 'order' : 'orders'}</p>
    </div>
  );
}

export default function SalesChart({ data = [] }) {
  const hasSales = data.some((day) => day.revenue > 0 || day.orders > 0);
  if (!hasSales) {
    return (
      <EmptyBlock
        icon={BarChart3}
        title="No sales recorded yet"
        text="Once orders start coming in, your daily revenue over the last 14 days will appear here."
        className="!py-12"
      />
    );
  }

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 8, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="salesGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c6a45b" stopOpacity={0.36} />
              <stop offset="100%" stopColor="#c6a45b" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee9df" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8a8479', fontSize: 11 }} dy={8} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: '#8a8479', fontSize: 11 }} tickFormatter={compactCurrency} width={72} />
          <Tooltip content={<SalesTooltip />} cursor={{ stroke: '#d8c59d', strokeDasharray: '4 4' }} />
          <Area type="monotone" dataKey="revenue" stroke="#b08d47" strokeWidth={2.4} fill="url(#salesGold)" activeDot={{ r: 5, fill: '#171614', stroke: '#c6a45b', strokeWidth: 2 }} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
