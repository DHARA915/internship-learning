import type { LoginFormValues } from '../schemas/login.schema';

/** Demo mode = development builds. Never pre-fills or shows credentials in production. */
export const isDemoMode = import.meta.env.DEV;

/** One demo login per role (seeded by the backend in development only). */
export const DEMO_ACCOUNTS: (LoginFormValues & { role: string; who: string })[] = [
  { role: 'Super Admin', who: 'System account', username: 'admin', password: 'admin' },
  { role: 'HR Manager', who: 'Olivia Bennett', username: 'hrmanager', password: 'HrManager@2026!' },
  { role: 'HR Executive', who: 'Ahmed Hassan', username: 'hrexecutive', password: 'HrExecutive@2026!' },
  { role: 'Reporting Manager', who: 'Daniel Nguyen', username: 'manager', password: 'Manager@Demo2026!' },
  { role: 'Employee', who: 'Hannah Kim', username: 'employee', password: 'Employee@Demo2026!' },
];

export const DEMO_CREDENTIALS: LoginFormValues = { username: DEMO_ACCOUNTS[0]!.username, password: DEMO_ACCOUNTS[0]!.password };
