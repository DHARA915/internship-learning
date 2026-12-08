import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/cn';
import { chartColor } from './chartPalette';
import { NoData } from './NoData';
import type { ChartDatum } from './types';

interface Props {
  data: ChartDatum[];
  /** Word above the total in the middle (default "Total"). */
  totalLabel?: string;
  /** Legend pills shown before "+N more" (default 3). */
  legendLimit?: number;
  height?: number;
  emptyText?: string;
}

/** Donut with the total in the middle and a legend of pills (the first few, then "+N more" that opens the rest). */
export function DonutChart({ data, totalLabel = 'Total', legendLimit = 3, height = 280, emptyText }: Props) {
  const [all, setAll] = useState(false);
  const total = data.reduce((n, d) => n + d.value, 0);
  if (!total) return <NoData text={emptyText} height={height} />;
  const shown = all ? data : data.slice(0, legendLimit);
  const more = data.length - legendLimit;
  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="96%" paddingAngle={1} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {data.map((d, i) => <Cell key={d.name} fill={chartColor(i)} />)}
            </Pie>
            <Tooltip formatter={(v, n) => [`${v} (${Math.round((Number(v) / total) * 100)}%)`, n]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-sm text-text-soft">{totalLabel}</p><p className="text-3xl font-semibold text-text-soft">{total}</p></div>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap items-center justify-center gap-2" aria-label="Legend">
        {shown.map((d) => (
          <li key={d.name} className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs">
            <span className="size-2 rounded-full" style={{ background: chartColor(data.indexOf(d)) }} />{d.name}<span className="text-text-soft">{d.value}</span>
          </li>
        ))}
        {more > 0 && (
          <li>
            <button type="button" onClick={() => setAll((v) => !v)} className={cn('rounded-full border border-dashed border-primary-line px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent')}>
              {all ? 'Show less' : `+${more} more`}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
