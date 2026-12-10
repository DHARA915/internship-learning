import type { HTMLAttributes } from 'react';
import { Badge } from '@/components/ui/badge';
import { STATE_LOOK, type StateName } from './stateColors';

/** A small badge in the colour of a state (Attendance, Leave). */
export function StateBadge({ state, className, ...rest }: HTMLAttributes<HTMLSpanElement> & { state: StateName }) {
  return <Badge tone="neutral" className={`${STATE_LOOK[state].badge} ${className ?? ''}`.trim()} {...rest} />;
}
