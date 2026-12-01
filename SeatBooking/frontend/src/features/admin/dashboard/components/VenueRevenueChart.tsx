import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../types';
import { CHART, money, moneyCompact } from '../chart';

type Venue = Dashboard['revenueByVenue'][number];

function VenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: Venue }[] }) {
  const v = active ? payload?.[0]?.payload : undefined;
  if (!v) return null;
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lg">
      <p className="font-bold">{money(v.revenue)}</p>
      <p className="text-xs text-muted-foreground">{v.name}, {v.city} · {v.seats} seat{v.seats === 1 ? '' : 's'}</p>
    </div>
  );
}

/**
 * Revenue per venue: ranked horizontal bars, largest first, ONE hue (the venues are not ordered,
 * so no colour ramp). Bars are 16px with a 4px rounded end, value at the tip.
 */
export function VenueRevenueChart({ venues }: { venues: Venue[] }) {
  if (venues.length === 0) {
    return <p className="flex h-28 items-center justify-center text-sm text-muted-foreground">No revenue in this period</p>;
  }
  const height = venues.length * 40 + 8;
  return (
    <div className="w-full" style={{ height }} role="img" aria-label={`Revenue by venue, ${venues.length} venues. Use the Table button for the values.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={venues} layout="vertical" margin={{ top: 4, right: 72, bottom: 4, left: 0 }} barCategoryGap={12}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tick={{ fill: CHART.text, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: CHART.axis }}
            tickFormatter={(name: string) => (name.length > 16 ? `${name.slice(0, 15)}…` : name)}
          />
          <Tooltip content={<VenueTooltip />} cursor={{ fill: 'var(--tertiary)' }} isAnimationActive={false} />
          <Bar dataKey="revenue" fill={CHART.accent} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey="revenue" position="right" formatter={(v: unknown) => moneyCompact(Number(v))} fill="var(--foreground)" fontSize={12} fontWeight={600} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
