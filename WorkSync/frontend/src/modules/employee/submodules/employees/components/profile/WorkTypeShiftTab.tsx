import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '@/components/ui/tabs';
import { usePermission } from '@/hooks/auth/usePermission';
import { useRotationAssigns } from '@/hooks/queries/employee/useRotationAssigns';
import { useShiftRequests } from '@/hooks/queries/employee/useShiftRequests';
import { useWorkTypeRequests } from '@/hooks/queries/employee/useWorkTypeRequests';
import { REQUEST_TABS } from '../../../requests/constants/requests.tabs';
import { ShiftRequestsTab } from '../../../requests/components/ShiftRequestsTab';
import { WorkTypeRequestsTab } from '../../../requests/components/WorkTypeRequestsTab';
import { RotationAssignTab } from '../../../work-schedules/components/RotationAssignTab';

import { SUBS, type Sub } from '../../constants/workTypeShift';

/** The number bubble: the employee's records in that list (only mounted when the viewer may open the list). */
function Count({ sub, employeeId }: { sub: Sub; employeeId: number }) {
  const employee_id = String(employeeId);
  const workTypeRequests = useWorkTypeRequests({ employee_id });
  const shiftRequests = useShiftRequests({ tab: 'requests', employee_id });
  const shiftSwaps = useShiftRequests({ tab: 'allocations', employee_id });
  const rotatingShift = useRotationAssigns('shift', { status: 'active', employee_id });
  const rotatingWorkType = useRotationAssigns('work_type', { status: 'active', employee_id });
  const queryBuilder = { 'work-type-request': workTypeRequests, 'shift-request': shiftRequests, 'shift-allocation': shiftSwaps, 'rotating-shift': rotatingShift, 'rotating-work-type': rotatingWorkType }[sub];
  return <TabCount value={queryBuilder.data?.length ?? 0} />;
}

const REQUEST = Object.fromEntries(REQUEST_TABS.map((tab) => [tab.value, tab])) as Record<(typeof REQUEST_TABS)[number]['value'], (typeof REQUEST_TABS)[number]>;

/**
 * Employee profile → Work Type & Shift (Horilla): this employee's work type requests, shift requests, shift allocations (swaps) and rotations.
 * It is the same lists as Requests and Work Schedules, limited to this employee: what you may see, create, edit, approve or delete follows your
 * permissions and how far each reaches (all, your team, or only you).
 */
export function WorkTypeShiftTab({ employeeId }: { employeeId: number }) {
  const { reaches } = usePermission();
  const subs = SUBS.filter((currentSub) => reaches(currentSub.permission, employeeId));
  const [chosen, setChosen] = useState<Sub>();
  const sub = subs.find((currentSub) => currentSub.id === chosen)?.id ?? subs[0]?.id;
  if (!sub) return null;
  return (
    <Tabs value={sub} onValueChange={(value) => setChosen(value as Sub)} className="space-y-4">
      <TabsList look="sub" aria-label="Sections">
        {subs.map((currentSub) => <TabsTrigger key={currentSub.id} value={currentSub.id} look="sub"><Count sub={currentSub.id} employeeId={employeeId} />{currentSub.label}</TabsTrigger>)}
      </TabsList>
      {/* Only the open section is mounted: a section never loads before it is opened. */}
      <TabsContent value={sub}>
        {sub === 'work-type-request' && <WorkTypeRequestsTab tab={REQUEST['work-type']} employeeId={employeeId} />}
        {sub === 'shift-request' && <ShiftRequestsTab tab={REQUEST['shift-request']} kind="requests" employeeId={employeeId} />}
        {sub === 'shift-allocation' && <ShiftRequestsTab tab={REQUEST['shift-inbox']} kind="allocations" employeeId={employeeId} />}
        {sub === 'rotating-shift' && <RotationAssignTab kind="shift" employeeId={employeeId} />}
        {sub === 'rotating-work-type' && <RotationAssignTab kind="work_type" employeeId={employeeId} />}
      </TabsContent>
    </Tabs>
  );
}
