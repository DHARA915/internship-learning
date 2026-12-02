/**
 * Typed environment variables. Kept dependency-free (no zod) so it doesn't
 * add weight to the first page load.
 */
const read = (key: keyof ImportMetaEnv, fallback: string): string => {
  const value = import.meta.env[key];
  return typeof value === 'string' && value.trim() !== '' ? value : fallback;
};

export const env = {
  VITE_API_BASE_URL: read('VITE_API_BASE_URL', '/api'),
  VITE_APP_NAME: read('VITE_APP_NAME', 'WorkSync'),
} as const;
