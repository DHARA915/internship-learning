/** localStorage keys (prefixed to avoid clashes). */
export const STORAGE_KEYS = {
  theme: 'worksync.theme',
  sidebarPinned: 'worksync.sidebarPinned',
  employeeSavedFilter: 'worksync.employee.savedFilter',
  contractSavedFilter: 'worksync.payroll.contractSavedFilter',
  employeeProfileTabs: 'worksync.employee.profileTabs',
  /** Per user (see userKey): columns shown and their order on the Employees / Contracts lists. */
  employeeListColumns: 'worksync.employee.listColumns',
  contractListColumns: 'worksync.payroll.contractListColumns',
  /** + '.<list>' (e.g. '.shift-schedules'): columns shown and their order on Employee → Configuration. */
  configurationColumns: 'worksync.configuration.columns',
} as const;
