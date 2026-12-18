import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { EmptyBlock } from '../common/StateBlocks';

const STATUS_COLORS = {
  pending: '#d99a4a',
  confirmed: '#4c7fd6',
  processing: '#7b6fd0',
  shipped: '#c6a45b',
  delivered: '#3f9b6b',
  cancelled: '#c65a50',
  refunded: '#8a8479',
};

function StatusTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 shadow-xl">
      <p className="text-[11px] font-semibold text-[var(--ink)]">{point.name}</p>
      <p className="text-[11px] text-[var(--muted)]">{point.value} {point.value === 1 ? 'order' : 'orders'}</p>
    </div>
  );
}

export default function OrderStatusChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (!total) {
    return (
      <EmptyBlock
        icon={PieChartIcon}
        title="No orders yet"
        text="Order statuses will be broken down here as soon as customers start checking out."
        className="!py-12"
      />
    );
  }

  return (
    <div>
      <div className="relative mx-auto h-[220px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={66}
              outerRadius={92}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#c6a45b'} />
              ))}
            </Pie>
            <Tooltip content={<StatusTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[38px] font-semibold leading-none text-[var(--ink)]">{total}</span>
          <span className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Total orders</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {data.map((entry) => {
          const percent = total ? Math.round((entry.value / total) * 100) : 0;
          return (
            <div key={entry.status} className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_COLORS[entry.status] || '#c6a45b' }} />
                <span className="truncate text-[var(--ink-soft)]">{entry.name}</span>
              </span>
              <span className="shrink-0 font-semibold text-[var(--ink)]">
                {entry.value} <span className="font-normal text-[var(--muted)]">· {percent}%</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
