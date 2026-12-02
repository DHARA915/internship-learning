import type { LoginFormValues } from '../schemas/login.schema';

/** Demo mode = development builds. Never pre-fills or shows credentials in production. */
export const isDemoMode = import.meta.env.DEV;

export const DEMO_CREDENTIALS: LoginFormValues = { username: 'admin', password: 'admin' };
