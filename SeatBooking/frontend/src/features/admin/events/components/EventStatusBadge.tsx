import { Badge } from '@/components/ui/badge';
import type { Event } from '@/features/events/types';

/** Draft / Published / Ended / Cancelled ("Ended" = published and already over). */
export function EventStatusBadge({ event }: { event: Pick<Event, 'status' | 'isPast'> }) {
  if (event.status === 'cancelled') return <Badge variant="inactive">Cancelled</Badge>;
  if (event.status === 'draft') return <Badge variant="option">Draft</Badge>;
  if (event.isPast) return <Badge variant="option">Ended</Badge>;
  return <Badge variant="active">Published</Badge>;
}
