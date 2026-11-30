import { cn } from '@/lib/utils';
import { SEAT_CATEGORIES } from '@/features/admin/seat-maps/categories';
import { formatPrice } from '@/features/events/format';
import type { SeatCategory } from '@/features/admin/seat-maps/types';

/** Categories with their price, then the status colours. */
export function SeatLegend({ prices }: { prices: Partial<Record<SeatCategory, number>> }) {
  const statuses = [
    { label: 'Your seats', className: 'border-brand bg-brand' },
    { label: 'Held by others', className: 'border-transparent bg-seat-held' },
    { label: 'Booked', className: 'border-transparent bg-seat-booked' },
  ];
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      {SEAT_CATEGORIES.filter((c) => prices[c.value] !== undefined).map((c) => (
        <li key={c.value} className="flex items-center gap-2">
          <span className={cn('size-4 rounded-t-md rounded-b-sm border', c.className)} aria-hidden />
          {c.label} <span className="font-semibold">{formatPrice(prices[c.value]!)}</span>
        </li>
      ))}
      <li className="hidden h-4 w-px bg-line tablet:block" aria-hidden />
      {statuses.map((s) => (
        <li key={s.label} className="flex items-center gap-2 text-muted-foreground">
          <span className={cn('size-4 rounded-t-md rounded-b-sm border', s.className)} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
