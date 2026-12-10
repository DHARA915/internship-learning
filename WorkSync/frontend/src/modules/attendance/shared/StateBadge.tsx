import type { HTMLAttributes } from 'react';
import { Badge } from '@/components/ui/badge';
import { STATE_LOOK, type AttendanceState } from './stateColors';

/** A small badge in the colour of an Attendance state. */
export function StateBadge({ state, className, ...rest }: HTMLAttributes<HTMLSpanElement> & { state: AttendanceState }) {
  return <Badge tone="neutral" className={`${STATE_LOOK[state].badge} ${className ?? ''}`.trim()} {...rest} />;
}
