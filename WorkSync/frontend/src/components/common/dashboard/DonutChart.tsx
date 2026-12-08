import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { chartColor } from './chartPalette';
import { ChartLegend } from './ChartLegend';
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
  const total = data.reduce((accumulator, chartDatum) => accumulator + chartDatum.value, 0);
  if (!total) return <NoData text={emptyText} height={height} />;
  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="96%" paddingAngle={1} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {data.map((chartDatum, index) => <Cell key={chartDatum.name} fill={chartColor(index)} />)}
            </Pie>
            <Tooltip formatter={(valueType, nameType) => [`${valueType} (${Math.round((Number(valueType) / total) * 100)}%)`, nameType]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-sm text-text-soft">{totalLabel}</p><p className="text-3xl font-semibold text-text-soft">{total}</p></div>
        </div>
      </div>
      <ChartLegend items={data.map((chartDatum, index) => ({ name: chartDatum.name, color: chartColor(index), value: chartDatum.value }))} limit={legendLimit} />
    </div>
  );
}
