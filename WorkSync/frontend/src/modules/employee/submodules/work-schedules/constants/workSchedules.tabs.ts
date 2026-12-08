import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type WorkScheduleTab = 'rotating-shift' | 'rotating-work-type' | 'shift-roster';

export interface WorkScheduleTabConfig { value: WorkScheduleTab; label: string; permission: string }

/** Horilla Employee → Work Schedules, in Horilla's order; each tab shows for its own view permission. */
export const WORK_SCHEDULE_TABS: WorkScheduleTabConfig[] = [
  { value: 'rotating-shift', label: 'Rotating Shift Assign', permission: P.rotatingShift.view },
  { value: 'rotating-work-type', label: 'Rotating Work Type Assign', permission: P.rotatingWorkType.view },
  { value: 'shift-roster', label: 'Shift Roster', permission: P.shiftRoster.view },
];

/** Any of the tabs opens the page. */
export const WORK_SCHEDULES_PERMISSION = [...new Set(WORK_SCHEDULE_TABS.map((tab) => tab.permission))];
