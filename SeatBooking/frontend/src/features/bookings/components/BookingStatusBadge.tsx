import { Badge } from '@/components/ui/badge';
import type { Booking } from '../types';

/** Confirmed / Attended (event over) / Cancelled / Event cancelled */
export function BookingStatusBadge({ booking }: { booking: Pick<Booking, 'status' | 'cancelledBy' | 'event'> }) {
  if (booking.status === 'cancelled') return <Badge variant="inactive">{booking.cancelledBy === 'event' ? 'Event cancelled' : 'Cancelled'}</Badge>;
  if (new Date(booking.event.endsAt).getTime() <= Date.now()) return <Badge variant="option">Completed</Badge>;
  return <Badge variant="active">Confirmed</Badge>;
}
