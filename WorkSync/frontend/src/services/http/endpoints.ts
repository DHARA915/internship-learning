/** Every API path in one place. Module services import from here. */
export const endpoints = {
  health: '/health',
  meta: '/meta',
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    me: '/auth/me',
  },
} as const;
