import { useMemo } from 'react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { endpoints } from '@/services/http/endpoints';
import { TabbedCard } from '@/components/common/TabbedCard';
import { WORK_SCHEDULE_TABS, type WorkScheduleTab } from '../constants/workSchedules.tabs';
import { RotationAssignTab } from '../components/RotationAssignTab';
import { ShiftRosterTab } from '../components/ShiftRosterTab';

/** Employee → Work Schedules (Horilla): Rotating Shift Assign, Rotating Work Type Assign and Shift Roster, each with its own view permission. */
export default function WorkSchedulesPage() {
  useDocumentTitle('Work Schedules');
  const { can } = usePermission();
  const tabs = useMemo(() => WORK_SCHEDULE_TABS.filter((t) => can(t.permission)).map((t) => ({ value: t.value, label: t.label })), [can]);
  // Assignments, rotations and roster changes made by other users show up without a page reload.
  useLiveRefresh(endpoints.rotatingShiftAssigns.events, queryKeys.rotationAssigns.all, can(PERMISSIONS.rotatingShift.view));
  useLiveRefresh(endpoints.rotatingWorkTypeAssigns.events, queryKeys.rotationAssigns.all, can(PERMISSIONS.rotatingWorkType.view));
  useLiveRefresh(endpoints.shiftRoster.events, queryKeys.shiftRoster.all, can(PERMISSIONS.shiftRoster.view));
  // A new request, swap or rotation changes the roster too.
  useLiveRefresh(endpoints.shiftRequests.events, queryKeys.shiftRoster.all, can(PERMISSIONS.shiftRoster.view));

  return (
    <TabbedCard<WorkScheduleTab> title="Work Schedules" tabs={tabs} label="Work schedules">
      {(tab) => (tab === 'rotating-shift' ? <RotationAssignTab key={tab} kind="shift" />
        : tab === 'rotating-work-type' ? <RotationAssignTab key={tab} kind="work_type" /> : <ShiftRosterTab key={tab} />)}
    </TabbedCard>
  );
}
