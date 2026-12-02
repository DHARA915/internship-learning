import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/modules/auth';
import { queryKeys } from '../queryKeys';

/** Signs out and drops every cached query (no data from the previous user survives). */
export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      qc.clear();
      qc.setQueryData(queryKeys.auth.me(), null);
    },
  });
}
