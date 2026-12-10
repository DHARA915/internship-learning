import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { useAttendanceRequest, useAttendanceRequestMutations } from '@/hooks/queries/attendance/useAttendanceRequests';
import { AttendanceRequestDetailDialog } from './RequestDetailDialog';
import { RejectDialog } from './RejectDialog';

const APPROVE_MESSAGE = {
  attendance: 'Are you sure you want to approve this request? The check-in / check-out is changed and the day becomes Confirmed.',
  confirmation: 'Are you sure you want to approve this request? The day becomes Confirmed.',
  overtime: 'Are you sure you want to approve this overtime request? The approved hours are saved on the day.',
} as const;

/**
 * One request opened on its own (from the icon on a day's row): its details with Approve and Reject for someone who may decide it.
 * The same details window and the same approve / reject steps as in Attendance Requests, so a request is decided one way everywhere.
 */
export function OpenRequestDialog({ requestId, onClose }: { requestId: number | null; onClose: () => void }) {
  const { data: request } = useAttendanceRequest(requestId);
  const mutations = useAttendanceRequestMutations();
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const row = requestId !== null && request?.id === requestId ? request : null;
  const fail = (error: Error) => toast.error(error.message);
  const noun = row?.kind === 'overtime' ? 'Overtime request' : 'Request';

  const approve = () => row && mutations.decide.mutate({ id: row.id, decision: 'approve' }, {
    onSuccess: () => { toast.success(`${noun} approved.`); onClose(); }, onError: fail, onSettled: () => setApproving(false),
  });
  const reject = (reason: string) => row && mutations.decide.mutate({ id: row.id, decision: 'reject', reason }, {
    onSuccess: () => { toast.success(`${noun} rejected.`); onClose(); }, onError: fail, onSettled: () => setRejecting(false),
  });

  return (
    <>
      <AttendanceRequestDetailDialog row={row} rows={row ? [row] : []} onNavigate={() => undefined} onClose={onClose}
        onApprove={() => setApproving(true)} onReject={() => setRejecting(true)} />
      <ConfirmDialog open={approving} message={row ? APPROVE_MESSAGE[row.kind] : ''} confirmLabel="Yes, Approve" busy={mutations.decide.isPending}
        onConfirm={approve} onOpenChange={(open) => !open && setApproving(false)} />
      <RejectDialog open={rejecting} count={1} busy={mutations.decide.isPending} onSubmit={reject} onClose={() => setRejecting(false)} />
    </>
  );
}
