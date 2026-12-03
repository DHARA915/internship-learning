import { useQuery } from '@tanstack/react-query';
import { authService, type Session } from '@/modules/auth';
import { ApiError } from '@/services/http/apiError';
import { queryKeys } from '../queryKeys';

/** Current session (user + permissions), or null when signed out. Cached for the whole session. */
export function useCurrentUser() {
  return useQuery<Session | null>({
    queryKey: queryKeys.auth.me(),
    queryFn: async () => {
      try {
        return await authService.me();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null; // not signed in — not an error
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}
