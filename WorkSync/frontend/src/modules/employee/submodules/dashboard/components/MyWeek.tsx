import { cn } from '@/lib/cn';
import { ChartCard, NoData } from '@/components/common/dashboard';
import type { DashboardWeekDay } from '../types/dashboard.types';

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const DATE = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });

/** The signed-in employee's next seven days: the shift for each day, OFF on days off, today highlighted. */
export function MyWeek({ week, today }: { week: DashboardWeekDay[]; today: string }) {
  return (
    <ChartCard title="My Week" subtitle="Your shift for the next 7 days">
      {!week.length ? <NoData text="No shift on record" height={120} /> : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {week.map((d) => {
            const at = new Date(`${d.date}T00:00:00`);
            return (
              <li key={d.date} className={cn('rounded-lg border px-3 py-3 text-center', d.date === today ? 'border-primary bg-accent' : 'border-border')}>
                <p className="text-xs text-text-soft">{DAY.format(at)} · {DATE.format(at)}</p>
                <p className={cn('mt-1 text-sm font-semibold', d.off ? 'text-text-soft' : 'text-foreground')}>{d.off ? 'OFF' : (d.shift_name ?? '-')}</p>
                {!d.off && d.start_time && <p className="text-[11px] text-text-soft">{d.start_time} – {d.end_time}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}
