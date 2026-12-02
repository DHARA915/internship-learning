/** Query-key factory: one place for every cache key, so invalidation stays consistent. */
export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => [...queryKeys.auth.all, 'me'] as const,
  },
  employees: {
    all: ['employees'] as const,
    list: (params: object) => [...queryKeys.employees.all, 'list', params] as const,
    ids: (params: object) => [...queryKeys.employees.all, 'ids', params] as const,
    detail: (id: number) => [...queryKeys.employees.all, 'detail', id] as const,
    lookups: () => ['lookups', 'employee'] as const,
  },
  contracts: {
    all: ['contracts'] as const,
    detail: (id: number) => [...queryKeys.contracts.all, 'detail', id] as const,
    current: (employeeId: number) => [...queryKeys.contracts.all, 'current', employeeId] as const,
    list: (params: object) => [...queryKeys.contracts.all, 'list', params] as const,
  },
} as const;
