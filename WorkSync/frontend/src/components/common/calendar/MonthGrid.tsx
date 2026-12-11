import type { ReactNode, RefObject } from 'react';
import { useMemo } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { DatesSetArg, EventContentArg } from '@fullcalendar/core';

/** A cell's colour: the event keeps the app's green by default; the others are the state colours of Leave and Attendance (`holiday` is pink, `muted` grey for a weekly off). */
export type CellTone = 'confirmed' | 'leave' | 'pending' | 'holiday' | 'muted';

interface MonthGridProps<Day extends { date: string }> {
  calendar: RefObject<FullCalendar | null>;
  /** One entry per date that has something to show. */
  days: Day[];
  /** What the cell shows. */
  renderDay: (day: Day) => ReactNode;
  /** The screen-reader text of the cell. */
  label: (day: Day) => string;
  /** The cell's colour (default `confirmed`). */
  tone?: (day: Day) => CellTone;
  /** A cell was clicked (only dates that have an entry). */
  onOpenDay?: (date: string) => void;
  onDatesSet: (arg: DatesSetArg) => void;
}

/**
 * The month grid every calendar page shares (Attendance, Leave): Monday first, one cell per date with an entry, the app's colours (`.worksync-calendar`).
 * The page brings the data, what a cell shows and what opening a day does; the month on screen comes from `useMonthCalendar`.
 */
export function MonthGrid<Day extends { date: string }>({ calendar, days, renderDay, label, tone, onOpenDay, onDatesSet }: MonthGridProps<Day>) {
  const events = useMemo(() => days.map((day) => ({ id: day.date, start: day.date, allDay: true, extendedProps: { day } })), [days]);
  const dates = useMemo(() => new Set(days.map((day) => day.date)), [days]);
  const renderEvent = ({ event }: EventContentArg) => {
    const day = event.extendedProps.day as Day;
    return <span className="flex min-w-0 flex-col px-1 py-0.5 text-left" aria-label={`${event.id}: ${label(day)}`}>{renderDay(day)}</span>;
  };
  return (
    <div className="worksync-calendar">
      <FullCalendar ref={calendar} plugins={[dayGridPlugin, interactionPlugin]} initialView="dayGridMonth" firstDay={1} headerToolbar={false} height="auto" fixedWeekCount={false}
        showNonCurrentDates={false} events={events} eventContent={renderEvent} dayMaxEvents={1} datesSet={onDatesSet}
        eventClassNames={({ event }) => ['cursor-pointer', `fc-tone-${tone?.(event.extendedProps.day as Day) ?? 'confirmed'}`]}
        eventClick={({ event }) => onOpenDay?.(event.id)} dateClick={({ dateStr }) => { if (dates.has(dateStr)) onOpenDay?.(dateStr); }} />
    </div>
  );
}
