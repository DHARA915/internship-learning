import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeeService, profileService, type EmployeeListParams, type HistoryParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useEmployeeNotes = (id: number) =>
  useQuery({ queryKey: queryKeys.employees.notes(id), queryFn: () => profileService.notes(id) });

export function useNoteMutations(id: number) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.employees.notes(id) });
  return {
    add: useMutation({ mutationFn: (description: string) => profileService.addNote(id, description), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (noteId: number) => profileService.removeNote(id, noteId), onSuccess: refresh }),
  };
}

export const useEmployeeDocuments = (id: number) =>
  useQuery({ queryKey: queryKeys.employees.documents(id), queryFn: () => profileService.documents(id) });

export function useDocumentMutations(id: number) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.employees.documents(id) });
  return {
    upload: useMutation({ mutationFn: ({ title, file }: { title: string; file: File }) => profileService.uploadDocument(id, title, file), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (docId: number) => profileService.removeDocument(id, docId), onSuccess: refresh }),
  };
}

export const useEmployeeHistory = (id: number, params: HistoryParams) =>
  useQuery({ queryKey: queryKeys.employees.history(id, params), queryFn: () => profileService.history(id, params), placeholderData: keepPreviousData });

/** Ids of the employee list (same filters / sort as the list page) for ‹ › on the profile. */
export const useEmployeeNeighbours = (params: Partial<EmployeeListParams>) =>
  useQuery({ queryKey: queryKeys.employees.ids(params), queryFn: () => employeeService.ids(params), staleTime: 60_000 });
