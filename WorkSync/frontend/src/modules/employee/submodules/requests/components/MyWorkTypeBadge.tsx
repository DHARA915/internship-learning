import { BriefcaseBusiness } from 'lucide-react';
import { usePermission } from '@/hooks/auth/usePermission';
import { useMyWorkType } from '@/hooks/queries/employee/useWorkTypeRequests';
import { CurrentValueBadge } from './CurrentValueBadge';

/** "Your work type: Hybrid" next to the Work Type Requests title. */
export function MyWorkTypeBadge() {
  const { employeeId } = usePermission();
  const { data } = useMyWorkType(employeeId !== null);
  if (employeeId === null || !data) return null;
  return <CurrentValueBadge icon={BriefcaseBusiness} label="Your work type" value={data.work_type_name} till={data.till} backTo={data.back_to}
    title="Your current work type" temporaryTitle="A temporary work type change is running" />;
}
