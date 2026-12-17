import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { salaryComponentService } from '@/modules/payroll';
import type { SalaryComponentBody, SalaryComponentParams } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

export const useSalaryComponents = (params: SalaryComponentParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.payroll.salaryComponents(params), queryFn: () => salaryComponentService.list(params), enabled });

/** After any change every Payroll list is read again. */
export function useSalaryComponentMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.payroll.all });
  return {
    create: useMutation({ mutationFn: (body: SalaryComponentBody) => salaryComponentService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: SalaryComponentBody }) => salaryComponentService.update(input.id, input.body), onSuccess: refresh }),
    setActive: useMutation({ mutationFn: (input: { id: number; isActive: boolean }) => salaryComponentService.setActive(input.id, input.isActive), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => salaryComponentService.remove(id), onSuccess: refresh }),
  };
}
