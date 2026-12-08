import { useState } from 'react';
import { cn } from '@/lib/cn';
import { ChartCard, SeriesChart } from '@/components/common/dashboard';
import type { DashboardCharts } from '../types/dashboard.types';

/** Hire vs Turnover: monthly lines for everyone, or hires and leavers per department, with Horilla's Overall / By Department switch. */
export function HireVsTurnover({ t }: { t: DashboardCharts['turnover'] }) {
  const [mode, setMode] = useState<'overall' | 'department'>('overall');
  const toggle = (
    <div role="group" aria-label="Group" className="flex gap-1 rounded-md bg-muted p-0.5 text-xs">
      {(['overall', 'department'] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
          className={cn('rounded px-2.5 py-1 font-medium', mode === m ? 'bg-card text-primary shadow-sm' : 'text-text-soft')}>{m === 'overall' ? 'Overall' : 'By Department'}</button>
      ))}
    </div>
  );
  return (
    <ChartCard title="Hire vs Turnover" subtitle={`6-month turnover rate: ${t.rate}%`} action={toggle}>
      {mode === 'overall'
        ? <SeriesChart data={t.months} xKey="label" type="line" series={[{ key: 'hires', label: 'Hires', color: '#22c55e' }, { key: 'leavers', label: 'Leavers', color: '#e54f38' }]} emptyText="No hires or leavers in the last 6 months" />
        : <SeriesChart data={t.by_department} xKey="department" series={[{ key: 'hires', label: 'Hires', color: '#22c55e' }, { key: 'leavers', label: 'Leavers', color: '#e54f38' }]} emptyText="No hires or leavers in the last 6 months" />}
    </ChartCard>
  );
}
