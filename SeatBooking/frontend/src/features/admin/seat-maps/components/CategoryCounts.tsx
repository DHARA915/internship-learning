import { cn } from '@/lib/utils';
import { SEAT_CATEGORIES } from '../categories';
import type { SeatCategory } from '../types';

/** "● Regular 120  ● VIP 24" — categories with 0 seats are hidden unless `showEmpty`. */
export function CategoryCounts({ counts, showEmpty, className }: { counts: Record<SeatCategory, number>; showEmpty?: boolean; className?: string }) {
  const items = SEAT_CATEGORIES.filter((c) => showEmpty || counts[c.value] > 0);
  if (items.length === 0) return <span className="text-sm text-muted-foreground">No seats</span>;
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)}>
      {items.map((c) => (
        <li key={c.value} className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium', c.className)}>
          <span className={cn('size-1.5 rounded-full', c.dotClassName)} aria-hidden />
          {c.label}
          <span className="font-semibold tabular-nums">{counts[c.value]}</span>
        </li>
      ))}
    </ul>
  );
}
