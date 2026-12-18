import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contractService, type ContractFormValues, type ContractListParams, type ContractStatus, type DocumentChange } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

/** Paged list; keeps the previous page on screen while the next loads. */
export const useContracts = (params: ContractListParams) =>
  useQuery({ queryKey: queryKeys.contracts.list(params), queryFn: () => contractService.list(params), placeholderData: keepPreviousData });

export const useContract = (id: number | undefined) =>
  useQuery({ queryKey: queryKeys.contracts.detail(id ?? 0), queryFn: () => contractService.get(id!), enabled: !!id, placeholderData: keepPreviousData });

/** Salary block on the employee form. Refetches when the tab regains focus (the contract is edited in another tab). */
export const useCurrentContract = (employeeId: number | undefined) =>
  useQuery({ queryKey: queryKeys.contracts.current(employeeId ?? 0), queryFn: () => contractService.current(employeeId!), enabled: !!employeeId, refetchOnWindowFocus: 'always' });

/** Work information that pre-fills a new contract once an employee is picked (fetched on demand, not cached). */
export const fetchContractDefaults = (employeeId: number) => contractService.employeeDefaults(employeeId);

export function useContractMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.contracts.all });
  return {
    create: useMutation({ mutationFn: (value: ContractFormValues) => contractService.create(value), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, values }: { id: number; values: ContractFormValues }) => contractService.update(id, values), onSuccess: refresh }),
    setStatus: useMutation({ mutationFn: ({ id, status }: { id: number; status: ContractStatus }) => contractService.setStatus(id, status), onSuccess: refresh }),
    remove: useMutation({
      mutationFn: (ids: number[]) => contractService.remove(ids),
      // Refresh everything except the deleted contracts' own detail (refetching those would 404), then drop them.
      onSuccess: async (_n, ids) => {
        const deleted = (key: readonly unknown[]) => key[1] === 'detail' && ids.includes(key[2] as number);
        await queryClient.invalidateQueries({ queryKey: queryKeys.contracts.all, predicate: (queryBuilder) => !deleted(queryBuilder.queryKey) });
        queryClient.removeQueries({ queryKey: queryKeys.contracts.all, predicate: (queryBuilder) => deleted(queryBuilder.queryKey) });
      },
    }),
    document: useMutation({
      mutationFn: async ({ id, change }: { id: number; change: DocumentChange }) => {
        if (change && 'file' in change) await contractService.uploadDocument(id, change.file);
        else if (change && 'remove' in change) await contractService.removeDocument(id);
      },
      onSuccess: refresh,
    }),
  };
}

/** Every id matching the current filters ("Select (N)"). */
export const fetchContractIds = (params: Partial<ContractListParams>) => contractService.ids(params);
