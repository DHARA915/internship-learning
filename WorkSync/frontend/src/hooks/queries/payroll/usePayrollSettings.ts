import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payrollSettingService } from '@/modules/payroll';
import type { PayrollSettingsBody } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

export const usePayrollSettings = (enabled = true) =>
  useQuery({ queryKey: queryKeys.payroll.settings(), queryFn: () => payrollSettingService.get(), enabled });

export function usePayrollSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (body: PayrollSettingsBody) => payrollSettingService.update(body), onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.payroll.all }) });
}
