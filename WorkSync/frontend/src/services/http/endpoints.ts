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
    nextBadge: '/employees/next-badge',
    export: '/employees/export',
    archive: '/employees/archive',
    bulkDelete: '/employees/bulk-delete',
    byId: (id: number) => `/employees/${id}`,
    photo: (id: number) => `/employees/${id}/photo`,
  },
  contracts: {
    root: '/contracts',
    current: '/contracts/current',
    ids: '/contracts/ids',
    export: '/contracts/export',
    bulkDelete: '/contracts/bulk-delete',
    status: (id: number) => `/contracts/${id}/status`,
    byId: (id: number) => `/contracts/${id}`,
    document: (id: number) => `/contracts/${id}/document`,
  },
  lookups: {
    employee: '/lookups/employee',
    create: (type: string) => `/lookups/${type}`,
  },
} as const;
