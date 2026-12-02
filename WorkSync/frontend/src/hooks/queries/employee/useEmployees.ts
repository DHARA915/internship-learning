import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeeService, type EmployeeFormValues, type EmployeeListParams, type PhotoChange } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

/** Paged list; keeps the previous page on screen while the next loads. */
export const useEmployees = (params: EmployeeListParams) =>
  useQuery({ queryKey: queryKeys.employees.list(params), queryFn: () => employeeService.list(params), placeholderData: keepPreviousData });

export const useEmployee = (id: number | undefined) =>
  useQuery({ queryKey: queryKeys.employees.detail(id ?? 0), queryFn: () => employeeService.get(id!), enabled: !!id });

/** Dropdown data (departments, positions …). Rarely changes → cached for 10 minutes. */
export const useEmployeeLookups = () =>
  useQuery({ queryKey: queryKeys.employees.lookups(), queryFn: employeeService.lookups, staleTime: 10 * 60_000 });

/** Create / update / archive / delete; every success refreshes lists and lookups. */
export function useEmployeeMutations() {
  const qc = useQueryClient();
  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.employees.all }),
    qc.invalidateQueries({ queryKey: queryKeys.employees.lookups() }),
  ]);
  return {
    create: useMutation({ mutationFn: (v: EmployeeFormValues) => employeeService.create(v), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, values }: { id: number; values: EmployeeFormValues }) => employeeService.update(id, values), onSuccess: refresh }),
    setActive: useMutation({ mutationFn: ({ ids, isActive }: { ids: number[]; isActive: boolean }) => employeeService.setActive(ids, isActive), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => employeeService.remove(ids), onSuccess: refresh }),
    photo: useMutation({
      mutationFn: async ({ id, change }: { id: number; change: PhotoChange }) => {
        if (change && 'file' in change) await employeeService.uploadPhoto(id, change.file);
        else if (change && 'remove' in change) await employeeService.removePhoto(id);
      },
      onSuccess: refresh,
    }),
  };
}

/** Every id matching the current filters ("Select (N)"). */
export const fetchEmployeeIds = (params: Partial<EmployeeListParams>) => employeeService.ids(params);
