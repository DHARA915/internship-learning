import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartLegend } from './ChartLegend';
import { chartColor } from './chartPalette';
import { NoData } from './NoData';

export interface StackGroup { name: string; segments: { name: string; value: number }[] }

interface Props {
  /** One bar per group; its segments stack in the group's colour, getting lighter upwards. */
  groups: StackGroup[];
  height?: number;
  /** Legend pills shown before "+N more" (default 7). */
  legendLimit?: number;
  moreLabel?: (hidden: number) => string;
  emptyText?: string;
}

/** Lighter and lighter shades of a group's colour for the segments, bottom to top. */
const TINTS = [1, 0.72, 0.52, 0.38, 0.28, 0.2, 0.14];
const tintOf = (index: number) => TINTS[Math.min(index, TINTS.length - 1)]!;
const withAlpha = (hex: string, alpha: number) => {
  const parsed = parseInt(hex.slice(1), 16);
  return `rgba(${(parsed >> 16) & 255}, ${(parsed >> 8) & 255}, ${parsed & 255}, ${alpha})`;
};

type Row = { name: string; _index: number; _group: StackGroup } & Record<string, unknown>;

/** Hover card: the group's name, then each segment with its colour square and value. */
function Tip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm shadow-lg">
      <p className="mb-2 font-medium text-text-soft">{row._group.name}</p>
      <ul className="space-y-1.5">
        {row._group.segments.map((segment, index) => (
          <li key={segment.name} className="flex items-center gap-2.5">
            <span className="size-3 rounded-[3px]" style={{ background: withAlpha(chartColor(row._index), tintOf(index)) }} />
            <span>{segment.name}:</span><strong>{segment.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Stacked bars, one per group (a department), no axis labels: the legend below names each group by its colour, and hovering a bar
 * fades the others and lists its segments (job positions). Job Position Headcount by Department.
 */
export function GroupedStackChart({ groups, height = 300, legendLimit = 7, moreLabel, emptyText }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const live = groups.filter((group) => group.segments.some((segment) => segment.value > 0));
  if (!live.length) return <NoData text={emptyText} height={height} />;
  const depth = Math.max(...live.map((stackGroup) => stackGroup.segments.length));
  const rows: Row[] = live.map((stackGroup, index) => ({
    name: stackGroup.name, _index: index, _group: stackGroup, ...Object.fromEntries(stackGroup.segments.map((segment, currentIndex) => [`s${currentIndex}`, segment.value])),
  }));

  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -14 }} barCategoryGap="22%"
            onMouseMove={(state) => setHover(state?.isTooltipActive && state.activeTooltipIndex !== undefined && state.activeTooltipIndex !== null ? Number(state.activeTooltipIndex) : null)}
            onMouseLeave={() => setHover(null)}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="name" hide />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
            <Tooltip content={<Tip />} cursor={{ fill: 'rgba(59,130,246,0.05)' }} />
            {Array.from({ length: depth }, (_, key) => (
              <Bar key={key} dataKey={`s${key}`} stackId="a" isAnimationActive={false}
                shape={(part: { x?: number; y?: number; width?: number; height?: number; index?: number; payload?: Row }) => {
                  if (!part.height || !part.payload) return <g />;
                  // Only the top segment of a bar has rounded corners.
                  const payload = part.payload;
                  const top = !Array.from({ length: depth - key - 1 }, (_, offset) => payload[`s${key + 1 + offset}`]).some((value) => Number(value ?? 0) > 0);
                  const index = part.index ?? 0;
                  const fade = hover === null || hover === index ? 1 : 0.3;
                  return <Rectangle x={part.x} y={part.y} width={part.width} height={part.height} radius={top ? [7, 7, 0, 0] : 0} stroke="#fff" strokeWidth={2}
                    fill={withAlpha(chartColor(index), tintOf(key) * fade)} />;
                }} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend items={live.map((stackGroup, index) => ({ name: stackGroup.name, color: chartColor(index) }))} limit={legendLimit} moreLabel={moreLabel} />
    </div>
  );
}
