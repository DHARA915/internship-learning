/** All app URLs in one place. Pages link with paths.x(), never hard-coded strings. */
export const paths = {
  root: () => '/',
  login: (redirect?: string) => (redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'),
  changePassword: () => '/change-password',
  settings: {
    users: () => '/settings/users',
    roles: () => '/settings/roles',
  },
  employee: {
    list: () => '/employee/employee-view',
    create: () => '/employee/employee-view-new',
    edit: (id: number) => `/employee/employee-view-update/${id}`,
    view: (id: number) => `/employee/employee-view/${id}`,
  },
  payroll: {
    contracts: () => '/payroll/view-contract',
    createContract: (employeeId?: number) => (employeeId ? `/payroll/create-contract?employee=${employeeId}` : '/payroll/create-contract'),
    updateContract: (id: number) => `/payroll/update-contract/${id}`,
  },
} as const;
