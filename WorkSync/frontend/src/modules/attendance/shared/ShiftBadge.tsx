import { Badge } from '@/components/ui/badge';
import type { DayShift } from '../submodules/attendances/types/attendance.types';

/** The shift of a day in a small badge ("Morning Shift · 09:00–18:00"), so a request is made against the real hours. */
export function ShiftBadge({ shift, loading = false }: { shift: DayShift | null | undefined; loading?: boolean }) {
  if (loading) return null;
  const hours = shift?.start_time && shift.end_time ? ` · ${shift.start_time}–${shift.end_time}` : '';
  return <Badge tone="neutral" className="mr-auto" title="The shift of this day">{shift ? `${shift.name}${hours}` : 'No shift'}</Badge>;
}
