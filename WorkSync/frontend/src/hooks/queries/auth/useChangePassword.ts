import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/modules/auth';
import { queryKeys } from '../queryKeys';

/** Changes the password (other sessions end) and reloads the session. */
export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.changePassword,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.auth.me() }),
  });
}

/** "Sign out other devices". */
export function useRevokeSessions() {
  return useMutation({ mutationFn: authService.revokeSessions });
}
