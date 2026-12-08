import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type Sub = 'work-type-request' | 'rotating-work-type' | 'shift-request' | 'shift-allocation' | 'rotating-shift';

/** Horilla's five sections of the Work Type & Shift tab, each shown only to people who may view that list for this employee. */
export const SUBS: { id: Sub; label: string; permission: string }[] = [
  { id: 'work-type-request', label: 'Work Type Request', permission: P.workTypeRequest.view },
  { id: 'rotating-work-type', label: 'Rotating Work Type', permission: P.rotatingWorkType.view },
  { id: 'shift-request', label: 'Shift Request', permission: P.shiftRequest.view },
  { id: 'shift-allocation', label: 'Shift Allocation', permission: P.shiftRequest.view },
  { id: 'rotating-shift', label: 'Rotating Shift', permission: P.rotatingShift.view },
];
/** Any of these opens the tab. */
export const WORK_TYPE_SHIFT_PERMISSIONS = [...new Set(SUBS.map((sub) => sub.permission))];

