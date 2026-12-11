import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type FullCalendar from '@fullcalendar/react';
import { describe, expect, it, vi } from 'vitest';
import { MonthGrid, MonthPicker, currentMonth } from '@/components/common/calendar';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

describe('MonthPicker', () => {
  it('picks a month and a year directly and jumps back to today, always as YYYY-MM', async () => {
    const onGo = vi.fn();
    render(<MonthPicker month="2026-12" onGo={onGo} />);
    expect(screen.getByLabelText('Month')).toBeInTheDocument();
    expect(screen.getByLabelText('Year')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onGo).toHaveBeenCalledWith(currentMonth());
  });
});

describe('MonthGrid', () => {
  const today = new Date();
  const date = `${currentMonth()}-${String(today.getDate()).padStart(2, '0')}`;

  it('shows one cell per entry with the page’s text and opens a day on click', async () => {
    const onOpenDay = vi.fn();
    render(<MonthGrid calendar={createRef<FullCalendar>()} days={[{ date, note: 'Hello' }]} renderDay={(day) => <span>{day.note}</span>} label={(day) => `note ${day.note}`} onOpenDay={onOpenDay} onDatesSet={() => undefined} />);
    await userEvent.click(screen.getByLabelText(`${date}: note Hello`));
    expect(onOpenDay).toHaveBeenCalledWith(date);
  });

  it.each(['leave', 'pending', 'holiday', 'muted'] as const)('colours a cell by the page’s tone (%s)', (tone) => {
    render(<MonthGrid calendar={createRef<FullCalendar>()} days={[{ date }]} renderDay={() => 'x'} label={() => 'cell'} tone={() => tone} onDatesSet={() => undefined} />);
    expect(document.querySelector(`.fc-tone-${tone}`)).toBeInTheDocument();
  });
});
