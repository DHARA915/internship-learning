import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { currentMonth, monthTitle } from './monthMath';

const MONTH_OPTIONS = Array.from({ length: 12 }, (_month, index) => ({ value: String(index + 1), label: monthTitle(`2026-${String(index + 1).padStart(2, '0')}`).split(' ')[0]! }));

/** Pick the month and the year directly (no stepping through months one by one), and jump back to today. `onGo` receives "YYYY-MM". */
export function MonthPicker({ month, onGo, idPrefix = 'cal' }: { month: string; onGo: (month: string) => void; idPrefix?: string }) {
  const thisYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const shown = Number(month.slice(0, 4));
    const first = Math.min(thisYear - 5, shown);
    const last = Math.max(thisYear + 1, shown);
    return Array.from({ length: last - first + 1 }, (_year, index) => ({ value: String(last - index), label: String(last - index) }));
  }, [month, thisYear]);
  return (
    <div className="flex items-end gap-2 max-md:w-full">
      <FormField type="select" name={`${idPrefix}-month`} id={`${idPrefix}-month`} label="Month" value={String(Number(month.slice(5)))} className="w-[150px] max-md:w-auto max-md:min-w-0 max-md:flex-[1.3]"
        options={MONTH_OPTIONS} onChange={(value) => value && onGo(`${month.slice(0, 4)}-${String(value).padStart(2, '0')}`)} />
      <FormField type="select" name={`${idPrefix}-year`} id={`${idPrefix}-year`} label="Year" value={month.slice(0, 4)} className="w-[100px] max-md:w-auto max-md:min-w-0 max-md:flex-1"
        options={yearOptions} onChange={(value) => value && onGo(`${value}-${month.slice(5)}`)} />
      <Button variant="outline" onClick={() => onGo(currentMonth())}>Today</Button>
    </div>
  );
}
