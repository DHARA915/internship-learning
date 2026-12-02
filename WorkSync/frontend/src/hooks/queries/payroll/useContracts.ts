import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contractService, type ContractFormValues, type DocumentChange } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

export const useContract = (id: number | undefined) =>
  useQuery({ queryKey: queryKeys.contracts.detail(id ?? 0), queryFn: () => contractService.get(id!), enabled: !!id });

/** Salary block on the employee form. Refetches when the tab regains focus (the contract is edited in another tab). */
export const useCurrentContract = (employeeId: number | undefined) =>
  useQuery({ queryKey: queryKeys.contracts.current(employeeId ?? 0), queryFn: () => contractService.current(employeeId!), enabled: !!employeeId, refetchOnWindowFocus: 'always' });

export function useContractMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.contracts.all });
  return {
    create: useMutation({ mutationFn: (v: ContractFormValues) => contractService.create(v), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, values }: { id: number; values: ContractFormValues }) => contractService.update(id, values), onSuccess: refresh }),
    document: useMutation({
      mutationFn: async ({ id, change }: { id: number; change: DocumentChange }) => {
        if (change && 'file' in change) await contractService.uploadDocument(id, change.file);
        else if (change && 'remove' in change) await contractService.removeDocument(id);
      },
      onSuccess: refresh,
    }),
  };
}
