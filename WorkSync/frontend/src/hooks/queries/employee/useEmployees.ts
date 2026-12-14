import { useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeeService, type EmployeeFormValues, type EmployeeListParams, type LookupType, type ScopedLookups, type PhotoChange } from '@/modules/employee';
import { narrowToPeople } from '@/utils/people';
import { queryKeys } from '../queryKeys';

/** Paged list; keeps the previous page on screen while the next loads. */
export const useEmployees = (params: EmployeeListParams) =>
  useQuery({ queryKey: queryKeys.employees.list(params), queryFn: () => employeeService.list(params), placeholderData: keepPreviousData });

/** `keepPrevious`: while another id loads, keep showing the last one (profile ‹ ›). Not for forms. */
export const useEmployee = (id: number | undefined, opts: { keepPrevious?: boolean } = {}) =>
  useQuery({
    queryKey: queryKeys.employees.detail(id ?? 0), queryFn: () => employeeService.get(id!), enabled: !!id,
    placeholderData: opts.keepPrevious ? keepPreviousData : undefined,
  });

/** Dropdown data (departments, positions …). Rarely changes → cached for 10 minutes. */
export const useEmployeeLookups = () =>
  useQuery({ queryKey: queryKeys.employees.lookups(), queryFn: employeeService.lookups, staleTime: 10 * 60_000 });

/**
 * Lookups for a filter drawer: the usual dropdown lists, but `employees` and `managers` are only the people the user's
 * scope for `permission` reaches (own / direct reports / department …), never the whole company. No permission (a closed dialog) = nothing is asked.
 */
export const useScopedLookups = (permission: string | undefined): { data: ScopedLookups | undefined } => {
  const { data: lookups } = useEmployeeLookups();
  const { data: people } = useQuery({
    queryKey: queryKeys.employees.people(permission ?? ''), queryFn: () => employeeService.people(permission!), staleTime: 60_000, enabled: !!permission,
  });
  const data = useMemo(() => (lookups && people ? { ...narrowToPeople(lookups, people.employees), employees: people.employees, managers: people.managers } : undefined), [lookups, people]);
  return { data };
};

/** What deleting these employees would affect (the delete-confirmation dialog). Empty `ids` asks for nothing. */
export const useEmployeeUsage = (ids: number[]) =>
  useQuery({ queryKey: queryKeys.employees.usage(ids), queryFn: () => employeeService.usage(ids), enabled: ids.length > 0 });

/** Badge ID suggestion for a new employee (always fresh). */
export const useNextBadge = (enabled: boolean) =>
  useQuery({ queryKey: [...queryKeys.employees.all, 'next-badge'], queryFn: employeeService.nextBadge, enabled, staleTime: 0, gcTime: 0 });

/** "Create New …" option inside the employee form dropdowns. */
export function useCreateLookup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, name, parentId }: { type: LookupType; name: string; parentId?: string }) => employeeService.createLookup(type, name, parentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.employees.lookups() }),
  });
}

/** Create / update / archive / delete; every success refreshes lists and lookups. */
export function useEmployeeMutations() {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.employees.lookups() }),
  ]);
  return {
    create: useMutation({ mutationFn: (value: EmployeeFormValues) => employeeService.create(value), onSuccess: refresh }),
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
