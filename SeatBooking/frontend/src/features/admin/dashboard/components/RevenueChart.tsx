import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../types';
import { CHART, longDate, money, moneyCompact, shortDate } from '../chart';

type Point = Dashboard['revenueByDay'][number];

/** Tooltip: the value leads, the date follows; bookings and seats underneath. */
function RevenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lg">
      <p className="flex items-center gap-2">
        <span className="h-0.5 w-3 rounded-full bg-chart-accent" aria-hidden />
        <span className="font-bold text-foreground">{money(p.revenue)}</span>
      </p>
      <p className="text-xs text-muted-foreground">{longDate(p.date)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{p.bookings} booking{p.bookings === 1 ? '' : 's'} · {p.seats} seat{p.seats === 1 ? '' : 's'}</p>
    </div>
  );
}

/** Revenue per day: one series, 2px line, 10% area wash, crosshair tooltip snapping to the day. */
export function RevenueChart({ data }: { data: Point[] }) {
  const empty = data.every((d) => d.revenue === 0);
  return (
    <div className="relative h-64 w-full" role="img" aria-label={`Revenue per day, ${data.length} days. Use the Table button for the values.`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revenue-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.14} />
              <stop offset="100%" stopColor={CHART.accent} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={CHART.grid} strokeWidth={1} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={{ fill: CHART.text, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: CHART.axis }}
            minTickGap={24}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={moneyCompact}
            tick={{ fill: CHART.text, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={64}
            allowDecimals={false}
          />
          <Tooltip content={<RevenueTooltip />} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} isAnimationActive={false} />
          <Area
            // straight segments: daily totals, no invented values between days
            type="linear"
            dataKey="revenue"
            stroke={CHART.accent}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="url(#revenue-wash)"
            dot={false}
            activeDot={{ r: 5, fill: CHART.accent, stroke: CHART.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      {empty && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          No confirmed bookings in this period
        </p>
      )}
    </div>
  );
}
