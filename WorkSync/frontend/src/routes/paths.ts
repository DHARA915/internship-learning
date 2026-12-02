/** All app URLs in one place. Pages link with paths.x(), never hard-coded strings. */
export const paths = {
  root: () => '/',
  login: (redirect?: string) => (redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'),
  employee: {
    list: () => '/employee/employee-view',
    create: () => '/employee/employee-view-new',
    edit: (id: number) => `/employee/employee-view-update/${id}`,
    view: (id: number) => `/employee/employee-view/${id}`,
  },
} as const;
