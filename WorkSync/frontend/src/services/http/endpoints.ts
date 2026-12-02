/** Every API path in one place. Module services import from here. */
export const endpoints = {
  health: '/health',
  meta: '/meta',
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    me: '/auth/me',
  },
  employees: {
    root: '/employees',
    ids: '/employees/ids',
    export: '/employees/export',
    archive: '/employees/archive',
    bulkDelete: '/employees/bulk-delete',
    byId: (id: number) => `/employees/${id}`,
    photo: (id: number) => `/employees/${id}/photo`,
  },
  lookups: {
    employee: '/lookups/employee',
  },
} as const;
