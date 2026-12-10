import { RequestExtra } from '../../my-leave-requests/components/RequestExtra';
import { formatDays } from '../../../shared/leave.format';
import { useLeaveApproval } from '@/hooks/queries/leave/useLeaveApprovals';
import type { LeaveApproval } from '../types/leaveApproval.types';

/** In a request's details: what a decision needs (the employee's balance of this type, who else is off) and what the employee wrote. */
export function ApprovalExtra({ row }: { row: LeaveApproval }) {
  const detail = useLeaveApproval(row.id);
  const balance = detail.data?.balance;
  const others = detail.data?.on_leave_too ?? [];
  return (
    <>
      {balance && (
        <section aria-label="Balance">
          <h3 className="mb-1 text-sm font-semibold">{row.leave_type.name} balance</h3>
          <p className="text-sm text-text-soft">
            {formatDays(balance.available_days)} left of {formatDays(balance.total_days)}
            {row.status === 'requested' && balance.waiting_days > 0 ? `, ${formatDays(balance.waiting_days)} more waiting for a decision` : ''}.
          </p>
        </section>
      )}
      {others.length > 0 && (
        <section aria-label="Also on leave">
          <h3 className="mb-1 text-sm font-semibold">Also on leave in the same dates</h3>
          <p className="text-sm text-text-soft">{others.join(', ')} (same department)</p>
        </section>
      )}
      <RequestExtra row={row} />
    </>
  );
}
