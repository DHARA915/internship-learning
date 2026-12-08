/** localStorage keys (prefixed to avoid clashes). */
export const STORAGE_KEYS = {
  theme: 'worksync.theme',
  sidebarPinned: 'worksync.sidebarPinned',
  employeeSavedFilter: 'worksync.employee.savedFilter',
  contractSavedFilter: 'worksync.payroll.contractSavedFilter',
  /** + '.<preference key>.user<id>': this browser's copy of a user's saved preference (shown before the server answers). */
  preferenceCache: 'worksync.pref',
} as const;

/** Per-user preferences saved in the database (/api/preferences). */
export const PREFERENCE_KEYS = {
  employeeListColumns: 'employee.listColumns',
  contractListColumns: 'payroll.contractListColumns',
  employeeProfileTabs: 'employee.profileTabs',
  /** + '.<list>' (e.g. '.shift-schedules'): columns shown and their order on Employee → Configuration. */
  configurationColumns: 'configuration.columns',
  /** Employee → Policies & Discipline → Disciplinary Actions: columns shown and their order. */
  disciplinaryColumns: 'employee.disciplinaryColumns',
  /** Employee → Requests → Shift Requests / Shift Allocations: columns shown and their order. */
  shiftRequestColumns: 'employee.shiftRequestColumns',
  shiftAllocationColumns: 'employee.shiftAllocationColumns',
  /** Employee → Dashboard: which widgets are shown and in what order (one per dashboard view). */
  employeeDashboardLayout: 'employee.dashboardLayout',
  /** Employee → Work Schedules: Rotating Shift / Work Type Assign columns. */
  rotatingShiftColumns: 'employee.rotatingShiftColumns',
  rotatingWorkTypeColumns: 'employee.rotatingWorkTypeColumns',
  /** Employee → Requests → Work Type Requests: columns shown and their order. */
  workTypeRequestColumns: 'employee.workTypeRequestColumns',
} as const;
