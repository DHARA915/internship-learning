import { Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { usePermission } from '@/hooks/auth/usePermission';
import { useMyShift } from '@/hooks/queries/employee/useShiftRequests';
import { formatDate } from '@/utils/date';

/** "Your shift: Night Shift" next to the Requests panel title; during a temporary change: "… till 13 Dec, then Night Shift". */
export function MyShiftBadge() {
  const { employeeId } = usePermission();
  const { data } = useMyShift(employeeId !== null);
  if (employeeId === null || !data) return null;
  const temporary = data.till ? ` · till ${formatDate(data.till)}${data.back_to ? `, then ${data.back_to}` : ''}` : '';
  return (
    <Badge tone="primary" className="py-1" title={temporary ? 'A temporary shift change is running' : 'Your current shift'}>
      <Clock className="size-3.5" /> Your shift: {data.shift_name ?? 'Not assigned'}{temporary}
    </Badge>
  );
}
