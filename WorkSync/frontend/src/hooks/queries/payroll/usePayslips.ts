import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payslipService } from '@/modules/payroll';
import type { PayslipParams } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

export const usePayslips = (params: PayslipParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.payroll.payslips(params), queryFn: () => payslipService.list(params), enabled, placeholderData: (previous) => previous });

/** Who can be given a payslip for a month (active, joined, with a contract that covers it): what the Generate page offers. */
export const useEligibleEmployees = (month: string) =>
  useQuery({ queryKey: queryKeys.payroll.eligible(month), queryFn: () => payslipService.eligible(month), enabled: month !== '' });

export const usePayslip = (id: number | null) =>
  useQuery({ queryKey: queryKeys.payroll.payslip(id ?? 0), queryFn: () => payslipService.get(id!), enabled: id !== null });

/** Every change reloads all Payroll lists and open payslips (a status change moves a row between chips). */
export function usePayslipMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.payroll.all });
  return {
    preview: useMutation({ mutationFn: (body: { month: string; employee_ids: number[] }) => payslipService.preview(body) }),
    generate: useMutation({ mutationFn: (body: { month: string; employee_ids: number[] }) => payslipService.generate(body), onSuccess: refresh }),
    confirm: useMutation({ mutationFn: (ids: number[]) => payslipService.confirm(ids), onSuccess: refresh }),
    makeDraft: useMutation({ mutationFn: (ids: number[]) => payslipService.makeDraft(ids), onSuccess: refresh }),
    markPaid: useMutation({ mutationFn: (input: { ids: number[]; paidOn: string }) => payslipService.markPaid(input.ids, input.paidOn), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => payslipService.remove(ids), onSuccess: refresh }),
  };
}
