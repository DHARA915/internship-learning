/** Built in this module (real data). */
export type LiveTab = 'about' | 'work-type-shift' | 'documents' | 'attendance' | 'leave' | 'projects' | 'timesheet' | 'assets';

export interface ProfileTab { id: string; label: string; live: LiveTab }

/** Employee profile tabs, in order. */
export const PROFILE_TABS: ProfileTab[] = [
  { id: 'about', label: 'About', live: 'about' },
  { id: 'work-type-shift', label: 'Work Type & Shift', live: 'work-type-shift' },
  { id: 'documents', label: 'Documents', live: 'documents' },
  { id: 'leave', label: 'Leave', live: 'leave' },
  { id: 'attendance', label: 'Attendance', live: 'attendance' },
  { id: 'projects', label: 'Projects', live: 'projects' },
  { id: 'timesheet', label: 'Timesheet', live: 'timesheet' },
  { id: 'assets', label: 'Assets', live: 'assets' },
];

/** Always shown, always first (lock in the tab chooser). */
export const LOCKED_PROFILE_TAB = 'about';
export const DEFAULT_PROFILE_TAB = LOCKED_PROFILE_TAB;
