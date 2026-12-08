import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/modules/auth';
import { queryKeys } from '../queryKeys';

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.login,
    onSuccess: (session) => queryClient.setQueryData(queryKeys.auth.me(), session),
  });
}
