/** localStorage keys (prefixed to avoid clashes). */
export const STORAGE_KEYS = {
  theme: 'worksync.theme',
  sidebarPinned: 'worksync.sidebarPinned',
  employeeSavedFilter: 'worksync.employee.savedFilter',
  contractSavedFilter: 'worksync.payroll.contractSavedFilter',
  employeeProfileTabs: 'worksync.employee.profileTabs',
  /** + '.<list>' (e.g. '.shift-schedules'): columns shown and their order on Employee → Configuration. */
  configurationColumns: 'worksync.configuration.columns',
} as const;
