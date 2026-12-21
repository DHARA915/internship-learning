import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeeService, profileService, type EmployeeListParams } from '@/modules/employee';
import { contractService } from '@/modules/payroll';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { queryKeys } from '../queryKeys';

export const useEmployeeDocuments = (id: number) =>
  useQuery({ queryKey: queryKeys.employees.documents(id), queryFn: () => profileService.documents(id) });

export function useDocumentMutations(id: number) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.employees.documents(id) });
  return {
    upload: useMutation({ mutationFn: ({ title, file }: { title: string; file: File }) => profileService.uploadDocument(id, title, file), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (docId: number) => profileService.removeDocument(id, docId), onSuccess: refresh }),
  };
}

/** Ids of the employee list (same filters / sort as the list page) for ‹ › on the profile. */
export const useEmployeeNeighbours = (params: Partial<EmployeeListParams>) =>
  useQuery({ queryKey: queryKeys.employees.ids(params), queryFn: () => employeeService.ids(params), staleTime: 60_000 });

/**
 * Loads the ‹ › neighbours in the background (profile, salary, and the open tab's list) so switching employees is instant.
 */
export function usePrefetchEmployees(ids: (number | undefined)[], tab: string) {
  const queryClient = useQueryClient();
  const { reaches } = usePermission();
  const key = ids.join(',');
  useEffect(() => {
    for (const id of ids) {
      if (!id) continue;
      void queryClient.prefetchQuery({ queryKey: queryKeys.employees.detail(id), queryFn: () => employeeService.get(id) });
      // Only what the viewer may read: a request they can't make would just come back 403.
      if (reaches(PERMISSIONS.contract.view, id)) void queryClient.prefetchQuery({ queryKey: queryKeys.contracts.current(id), queryFn: () => contractService.current(id) });
      if (tab === 'documents' && reaches(PERMISSIONS.document.view, id)) void queryClient.prefetchQuery({ queryKey: queryKeys.employees.documents(id), queryFn: () => profileService.documents(id) });
    }
  }, [key, tab, queryClient]); // eslint-disable-line react-hooks/exhaustive-deps
}
