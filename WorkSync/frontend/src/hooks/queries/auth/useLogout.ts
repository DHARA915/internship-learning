import { useContext } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ReactReduxContext } from 'react-redux';
import { listsActions } from '@/store/slices/lists.slice';
import { authService } from '@/modules/auth';
import { ApiError } from '@/services/http/apiError';
import { clearAllDrafts } from '@/utils/formDraft';
import { queryKeys } from '../queryKeys';

/** The server refuses to sign out while the Attendance clock is running (409): the person is still signed in. */
export const isCheckedInBlock = (error: unknown) => error instanceof ApiError && error.status === 409;

/** Signs out and drops every cached query, every unsaved form draft and every list's remembered search and filters (nothing from the previous user survives). Nothing is dropped when the sign-out was refused. */
export function useLogout() {
  const queryClient = useQueryClient();
  const store = useContext(ReactReduxContext)?.store;
  return useMutation({
    mutationFn: authService.logout,
    onSettled: (_data, error) => {
      if (isCheckedInBlock(error)) return;
      clearAllDrafts();
      store?.dispatch(listsActions.resetLists());
      queryClient.clear();
      queryClient.setQueryData(queryKeys.auth.me(), null);
    },
  });
}
