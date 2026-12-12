import { useState } from 'react';
import { cn } from '@/lib/cn';
import { ChartCard, SeriesChart, chartColor } from '@/components/common/dashboard';
import type { DashboardCharts } from '../types/dashboard.types';
import { Button } from '@/components/ui/button';

/** Hire vs Turnover: monthly lines for everyone, or hires and leavers per department, with Horilla's Overall / By Department switch. */
export function HireVsTurnover({ t: value }: { t: DashboardCharts['turnover'] }) {
  const [mode, setMode] = useState<'overall' | 'department'>('overall');
  const toggle = (
    <div role="group" aria-label="Group" className="flex gap-1 rounded-md bg-muted p-0.5 text-xs">
      {(['overall', 'department'] as const).map((currentMode) => (
        <Button variant="bare" key={currentMode} type="button" aria-pressed={mode === currentMode} onClick={() => setMode(currentMode)}
          className={cn('rounded px-2.5 py-1 font-medium', mode === currentMode ? 'bg-card text-primary shadow-sm' : 'text-text-soft')}>{currentMode === 'overall' ? 'Overall' : 'By Department'}</Button>
      ))}
    </div>
  );
  return (
    <ChartCard title="Hire vs Turnover" subtitle={`6-month turnover rate: ${value.rate}%`} action={toggle}>
      {mode === 'overall'
        ? <SeriesChart data={value.months} xKey="label" type="line" series={[{ key: 'hires', label: 'Hires', color: chartColor(1) }, { key: 'leavers', label: 'Leavers', color: chartColor(0) }]} emptyText="No hires or leavers in the last 6 months" />
        : <SeriesChart data={value.by_department} xKey="department" series={[{ key: 'hires', label: 'Hires', color: chartColor(1) }, { key: 'leavers', label: 'Leavers', color: chartColor(0) }]} emptyText="No hires or leavers in the last 6 months" />}
    </ChartCard>
  );
}
