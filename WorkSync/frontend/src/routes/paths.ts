/** All app URLs in one place. Pages link with paths.x(), never hard-coded strings. */
export const paths = {
  root: () => '/',
  login: (redirect?: string) => (redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'),
} as const;
