import type { StaticTabConfig } from '../components/profile/StaticTab';

/** Built in this module (real data). */
export type LiveTab = 'about' | 'groups-permissions' | 'note' | 'documents' | 'history' | 'bonus-points';

export interface ProfileTab { id: string; label: string; live?: LiveTab; static?: StaticTabConfig }

/** Horilla profile tabs, in order. Tabs owned by modules that don't exist yet are static (layout, no records). */
export const PROFILE_TABS: ProfileTab[] = [
  { id: 'about', label: 'About', live: 'about' },
  { id: 'work-type-shift', label: 'Work Type & Shift', static: { subTabs: ['Work Type Request', 'Rotating Work Type', 'Shift Request', 'Shift Allocation', 'Rotating Shift'], toolbar: true } },
  { id: 'groups-permissions', label: 'Groups & Permissions', live: 'groups-permissions' },
  { id: 'note', label: 'Note', live: 'note' },
  { id: 'documents', label: 'Documents', live: 'documents' },
  { id: 'mail-log', label: 'Mail Log', static: {} },
  { id: 'history', label: 'History', live: 'history' },
  { id: 'scheduled-interviews', label: 'Scheduled Interviews', static: { columns: ['Candidate', 'Interviewer', 'Date', 'Time', 'Description', 'Status'], empty: 'No interviews have been scheduled' } },
  { id: 'leave', label: 'Leave', static: { columns: ['Leave Type', 'Start Date', 'End Date', 'Requested Days', 'Status'] } },
  { id: 'performance', label: 'Performance', static: { subTabs: ['Objectives', 'Feedback'], columns: ['Title', 'Managers', 'Key Results', 'Duration', 'Progress', 'Status'] } },
  { id: 'onboarding', label: 'Onboarding', static: { empty: 'No onboarding record found.', hint: 'This employee was not onboarded through a recruitment candidate.' } },
  { id: 'asset', label: 'Asset', static: { subTabs: ['Assets', 'Asset Request'], columns: ['Asset', 'Category', 'Warranty Expiry Date', 'Status', 'Assigned Date'] } },
  { id: 'attendance', label: 'Attendance', static: { subTabs: ['Requested Attendances', 'Validate Attendances', 'All Attendances'], toolbar: true, columns: ['Employee', 'Date', 'Check-In', 'Check-Out', 'Shift', 'At Work'] } },
  { id: 'penalty-account', label: 'Penalty Account', static: { columns: ['Leave Type', 'Minus Leaves', 'Deducted Amount', 'Penalty Amount', 'Created Date'] } },
  { id: 'payroll', label: 'Payroll', static: { columns: ['Employee', 'Start date', 'End date', 'Batch', 'Gross Pay', 'Deduction', 'Net Pay', 'Status'], empty: 'No payslips have been generated' } },
  { id: 'allowance-deduction', label: 'Allowance & Deduction', static: { subTabs: ['Allowances', 'Deductions'], columns: ['Title', 'Is Taxable', 'Is Condition Based', 'Is Fixed', 'Amount', 'Based On'] } },
  { id: 'bonus-points', label: 'Bonus Points', live: 'bonus-points' },
  { id: 'projects', label: 'Projects', static: { columns: ['Project', 'Project Manager', 'Start Date', 'End Date', 'Status'] } },
];

/** Always shown, always first (lock in the tab chooser). */
export const LOCKED_PROFILE_TAB = 'about';
export const DEFAULT_PROFILE_TAB = LOCKED_PROFILE_TAB;
