import { CalendarDays } from 'lucide-react';
import { StatCard } from '@/components/common/dashboard';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useLeaveBalances } from '@/hooks/queries/leave/useLeaveBalances';
import { formatDays } from '../../../shared/leave.format';

/** The employee's own balances above their requests: what is still free of each leave type, and the year's total. Nothing when they have none. */
export function LeaveBalanceCards() {
  const { can, employeeId } = usePermission();
  const { data } = useLeaveBalances({ view: 'own', page: 1, per_page: 50 }, can(P.leaveBalance.view) && employeeId !== null);
  const balances = data?.data ?? [];
  if (!balances.length) return null;
  return (
    <section aria-label="My leave balance" className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {balances.map((balance) => (
        <StatCard key={balance.id} label={balance.leave_type.name} value={formatDays(balance.available_days)} icon={CalendarDays} tone="blue"
          hint={`of ${formatDays(balance.total_days)}${balance.used_days > 0 ? ` · ${formatDays(balance.used_days)} taken` : ''}`} />
      ))}
    </section>
  );
}
