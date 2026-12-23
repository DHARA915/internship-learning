import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartColor } from './chartPalette';
import { NoData } from './NoData';
import type { ChartDatum } from './types';

interface Props {
  data: ChartDatum[];
  /** Width of the name column in px. */
  labelWidth?: number;
  /** One colour for every bar (default: the palette's blue). */
  color?: string;
  /** Row height in px; the chart grows with the number of bars. */
  rowHeight?: number;
  emptyText?: string;
}

/** Horizontal bars with the value written inside each one (Employees Per Reporting Manager). */
export function HorizontalBarChart({ data, labelWidth = 120, color = chartColor(3), rowHeight = 38, emptyText }: Props) {
  if (!data.length) return <NoData text={emptyText} />;
  const height = Math.max(160, data.length * rowHeight + 20);
  return (
    // On a phone the shortest bars are narrower than their figure, so the figures are smaller there.
    <div style={{ height }} className="max-md:[&_.recharts-label-list_text]:text-[10px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }} barCategoryGap="22%">
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis type="category" dataKey="name" width={labelWidth} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--text-soft, #6b7280)' }} interval={0} />
          <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
          <Bar dataKey="value" radius={[4, 4, 4, 4]} isAnimationActive={false}>
            {data.map((chartDatum) => <Cell key={chartDatum.name} fill={color} />)}
            <LabelList dataKey="value" position="insideRight" fill="#fff" fontSize={12} fontWeight={600} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
