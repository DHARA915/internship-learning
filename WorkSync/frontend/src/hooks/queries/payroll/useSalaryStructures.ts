import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { salaryStructureService } from '@/modules/payroll';
import type { CtcPreviewBody, SalaryStructureBody, SalaryStructureParams } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

export const useSalaryStructures = (params: SalaryStructureParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.payroll.salaryStructures(params), queryFn: () => salaryStructureService.list(params), enabled });

/** The structures a contract can choose from (for the contract form's select). */
export const useSalaryStructureOptions = () =>
  useQuery({ queryKey: queryKeys.payroll.salaryStructureOptions(), queryFn: () => salaryStructureService.options() });

/** The live monthly CTC split under the structure and contract forms (kept while the next one loads, so the panel does not flicker). */
export const useCtcPreview = (body: CtcPreviewBody | null) =>
  useQuery({ queryKey: queryKeys.payroll.ctcPreview(body ?? {}), queryFn: () => salaryStructureService.preview(body!), enabled: body !== null, placeholderData: (previous) => previous });

/** One structure with its lines (to edit it, or to show its details). */
export const useSalaryStructure = (id: number | null) =>
  useQuery({ queryKey: queryKeys.payroll.salaryStructure(id ?? 0), queryFn: () => salaryStructureService.get(id!), enabled: id !== null, placeholderData: keepPreviousData });

/** After any change every Payroll list is read again (a component's "used in" and a structure's totals change too). */
export function useSalaryStructureMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.payroll.all });
  return {
    create: useMutation({ mutationFn: (body: SalaryStructureBody) => salaryStructureService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: SalaryStructureBody }) => salaryStructureService.update(input.id, input.body), onSuccess: refresh }),
    setActive: useMutation({ mutationFn: (input: { id: number; isActive: boolean }) => salaryStructureService.setActive(input.id, input.isActive), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => salaryStructureService.remove(id), onSuccess: refresh }),
  };
}
