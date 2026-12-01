import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import type { Dashboard } from '../types';
import { money } from '../chart';

const at = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** The latest bookings, newest first. */
export function RecentBookingsList({ bookings }: { bookings: Dashboard['recentBookings'] }) {
  if (bookings.length === 0) {
    return <p className="flex h-28 items-center justify-center text-sm text-muted-foreground">No bookings yet</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-line">
      {bookings.map((b) => (
        <li key={b.id} className="flex items-center gap-3 py-2.5 first:pt-0">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{b.customer} <span className="font-normal text-muted-foreground">· {b.event}</span></p>
            <p className="text-xs text-muted-foreground"><span className="font-mono font-semibold">{b.code}</span> · {at.format(new Date(b.createdAt))} · {b.seatCount} seat{b.seatCount === 1 ? '' : 's'}</p>
          </div>
          <div className="text-right">
            <p className={`text-sm font-semibold tabular-nums ${b.status === 'cancelled' ? 'text-muted-foreground line-through' : ''}`}>{money(b.totalAmount)}</p>
            {b.status === 'cancelled' && <Badge variant="inactive">Cancelled</Badge>}
          </div>
        </li>
      ))}
      <li className="pt-3"><Link to="/admin/reservations" className="text-sm font-medium text-brand hover:underline">All reservations →</Link></li>
    </ul>
  );
}
