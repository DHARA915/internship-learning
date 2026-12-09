/** Query-key factory: one place for every cache key, so invalidation stays consistent. */
export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => [...queryKeys.auth.all, 'me'] as const,
    preferences: (userId: number) => [...queryKeys.auth.all, 'preferences', userId] as const,
  },
  employees: {
    all: ['employees'] as const,
    list: (params: object) => [...queryKeys.employees.all, 'list', params] as const,
    ids: (params: object) => [...queryKeys.employees.all, 'ids', params] as const,
    detail: (id: number) => [...queryKeys.employees.all, 'detail', id] as const,
    notes: (id: number) => [...queryKeys.employees.all, 'notes', id] as const,
    documents: (id: number) => [...queryKeys.employees.all, 'documents', id] as const,
    history: (id: number, params: object) => [...queryKeys.employees.all, 'history', id, params] as const,
    lookups: () => ['lookups', 'employee'] as const,
    /** Employees / managers the signed-in user may see for one permission. */
    people: (permission: string) => ['lookups', 'people', permission] as const,
    /** Under `employees` so any employee change refreshes the chart. */
    orgChart: () => [...queryKeys.employees.all, 'org-chart'] as const,
  },
  accounts: {
    all: ['accounts'] as const,
    list: (params: object) => [...queryKeys.accounts.all, 'list', params] as const,
    candidates: (search: string) => [...queryKeys.accounts.all, 'candidates', search] as const,
    roles: () => [...queryKeys.accounts.all, 'roles'] as const,
  },
  roles: {
    all: ['roles'] as const,
  },
  configuration: {
    all: ['configuration'] as const,
    list: (type: string, params: object) => [...queryKeys.configuration.all, type, params] as const,
  },
  organization: {
    all: ['organization'] as const,
    list: (type: string, params: object) => [...queryKeys.organization.all, type, params] as const,
  },
  policies: {
    all: ['policies'] as const,
    list: (params: object) => [...queryKeys.policies.all, 'list', params] as const,
    detail: (id: number) => [...queryKeys.policies.all, 'detail', id] as const,
    audiencePreview: (audience: object) => [...queryKeys.policies.all, 'audience-preview', audience] as const,
  },
  disciplinaryActions: {
    all: ['disciplinary-actions'] as const,
    list: (params: object) => [...queryKeys.disciplinaryActions.all, 'list', params] as const,
    options: () => [...queryKeys.disciplinaryActions.all, 'options'] as const,
    actionTypes: () => [...queryKeys.disciplinaryActions.all, 'action-types'] as const,
  },
  shiftRequests: {
    all: ['shift-requests'] as const,
    list: (params: object) => [...queryKeys.shiftRequests.all, 'list', params] as const,
    options: () => [...queryKeys.shiftRequests.all, 'options'] as const,
    myShift: () => [...queryKeys.shiftRequests.all, 'my-shift'] as const,
    comments: (id: number) => [...queryKeys.shiftRequests.all, 'comments', id] as const,
  },
  rotationAssigns: {
    all: ['rotation-assigns'] as const,
    list: (kind: string, params: object) => [...queryKeys.rotationAssigns.all, kind, 'list', params] as const,
    options: (kind: string) => [...queryKeys.rotationAssigns.all, kind, 'options'] as const,
  },
  employeeDashboard: { all: ['employee-dashboard'] as const },
  shiftRoster: {
    all: ['shift-roster'] as const,
    list: (params: object) => [...queryKeys.shiftRoster.all, 'list', params] as const,
    options: () => [...queryKeys.shiftRoster.all, 'options'] as const,
  },
  workTypeRequests: {
    all: ['work-type-requests'] as const,
    list: (params: object) => [...queryKeys.workTypeRequests.all, 'list', params] as const,
    options: () => [...queryKeys.workTypeRequests.all, 'options'] as const,
    myWorkType: () => [...queryKeys.workTypeRequests.all, 'my-work-type'] as const,
    comments: (id: number) => [...queryKeys.workTypeRequests.all, 'comments', id] as const,
  },
  documentRequests: {
    all: ['document-requests'] as const,
    list: (params: object) => [...queryKeys.documentRequests.all, 'list', params] as const,
    options: () => [...queryKeys.documentRequests.all, 'options'] as const,
  },
  faq: {
    all: ['faq'] as const,
    categories: (params: object) => [...queryKeys.faq.all, 'categories', params] as const,
    category: (id: number) => [...queryKeys.faq.all, 'category', id] as const,
    faqs: (params: object) => [...queryKeys.faq.all, 'faqs', params] as const,
    tags: () => [...queryKeys.faq.all, 'tags'] as const,
    tagList: (params: object) => [...queryKeys.faq.all, 'tags', params] as const,
    templates: () => [...queryKeys.faq.all, 'templates'] as const,
  },
  attendance: {
    all: ['attendance'] as const,
    clock: () => [...queryKeys.attendance.all, 'clock'] as const,
    activities: (params: object) => [...queryKeys.attendance.all, 'activities', params] as const,
    days: (params: object) => [...queryKeys.attendance.all, 'days', params] as const,
    day: (id: number) => [...queryKeys.attendance.all, 'day', id] as const,
    requests: (params: object) => [...queryKeys.attendance.all, 'requests', params] as const,
    dashboard: (view: string) => [...queryKeys.attendance.all, 'dashboard', view] as const,
    calendar: (params: object) => [...queryKeys.attendance.all, 'calendar', params] as const,
    calendarDay: (params: object) => [...queryKeys.attendance.all, 'calendar-day', params] as const,
  },
  contracts: {
    all: ['contracts'] as const,
    detail: (id: number) => [...queryKeys.contracts.all, 'detail', id] as const,
    current: (employeeId: number) => [...queryKeys.contracts.all, 'current', employeeId] as const,
    list: (params: object) => [...queryKeys.contracts.all, 'list', params] as const,
  },
} as const;
