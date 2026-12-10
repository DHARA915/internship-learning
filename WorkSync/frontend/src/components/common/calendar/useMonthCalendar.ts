import { useRef, useState } from 'react';
import type FullCalendar from '@fullcalendar/react';
import type { DatesSetArg } from '@fullcalendar/core';
import { currentMonth } from './monthMath';

/**
 * The state every month calendar shares: the month on screen ("YYYY-MM"), a ref to the calendar, `goTo` to jump to a month, and `onDatesSet`, which
 * follows the library (it owns the visible month) so the data request always matches what is shown.
 */
export function useMonthCalendar() {
  const calendar = useRef<FullCalendar>(null);
  const [month, setMonth] = useState(currentMonth());
  const goTo = (target: string) => calendar.current?.getApi().gotoDate(`${target}-01`);
  const onDatesSet = ({ view }: DatesSetArg) => {
    const start = view.currentStart;
    setMonth(`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`);
  };
  return { calendar, month, goTo, onDatesSet };
}
