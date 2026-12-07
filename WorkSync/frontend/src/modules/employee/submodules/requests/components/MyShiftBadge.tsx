import { Clock } from 'lucide-react';
import { usePermission } from '@/hooks/auth/usePermission';
import { useMyShift } from '@/hooks/queries/employee/useShiftRequests';
import { CurrentValueBadge } from './CurrentValueBadge';

/** "Your shift: Night Shift" next to the shift panels' title. */
export function MyShiftBadge() {
  const { employeeId } = usePermission();
  const { data } = useMyShift(employeeId !== null);
  if (employeeId === null || !data) return null;
  return <CurrentValueBadge icon={Clock} label="Your shift" value={data.shift_name} till={data.till} backTo={data.back_to}
    title="Your current shift" temporaryTitle="A temporary shift change is running" />;
}
