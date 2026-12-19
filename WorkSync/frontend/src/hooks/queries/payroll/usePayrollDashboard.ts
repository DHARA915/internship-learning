import { useQuery } from '@tanstack/react-query';
import { payrollDashboardService } from '@/modules/payroll';
import type { PayrollDashboardView } from '@/modules/payroll';
import { queryKeys } from '../queryKeys';

/** The Payroll dashboard for `view` (my own pay, or the company's payroll for HR) and, for the company view, the finished month ('' = the last one). */
export const usePayrollDashboard = (view: PayrollDashboardView, month: string) =>
  useQuery({ queryKey: queryKeys.payroll.dashboard(view, month), queryFn: () => payrollDashboardService.get(view, month), refetchOnWindowFocus: 'always' });
