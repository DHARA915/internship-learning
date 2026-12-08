import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartColor } from './chartPalette';
import { NoData } from './NoData';

export interface Series { key: string; label: string; color?: string }

interface Props<Row> {
  data: Row[];
  /** Key of the x-axis value in each row. */
  xKey: string;
  series: Series[];
  type?: 'line' | 'bar';
  /** Stack the bars (bar type). */
  stacked?: boolean;
  height?: number;
  emptyText?: string;
}

/** Lines or (stacked) vertical bars over a category axis, with grid, legend and tooltip: Hire vs Turnover, headcount by department. */
export function SeriesChart<Row extends object>({ data, xKey, series, type = 'bar', stacked = false, height = 280, emptyText }: Props<Row>) {
  const hasData = data.some((r) => series.some((s) => Number((r as Record<string, unknown>)[s.key] ?? 0) > 0));
  if (!hasData) return <NoData text={emptyText} height={height} />;
  const axis = { tick: { fontSize: 12, fill: '#6b7280' }, tickLine: false, axisLine: false } as const;
  const common = { data: data as Record<string, unknown>[], margin: { top: 8, right: 8, bottom: 0, left: -18 } };
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {type === 'line' ? (
          <LineChart {...common}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey={xKey} {...axis} /><YAxis allowDecimals={false} {...axis} />
            <Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color ?? chartColor(i)} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />)}
          </LineChart>
        ) : (
          <BarChart {...common}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey={xKey} {...axis} interval={0} /><YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? chartColor(i)} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [4, 4, 0, 0]} isAnimationActive={false} />)}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
