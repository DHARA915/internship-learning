import { useAttendanceRequest } from '@/hooks/queries/attendance/useAttendanceRequests';
import { useRequestDecision } from '../hooks/useRequestDecision';
import { AttendanceRequestDetailDialog } from './RequestDetailDialog';

/**
 * One request opened on its own (from the day modal): its details with Approve and Reject for someone who may decide it.
 * The same details window and the same approve / reject steps as in Attendance Requests, so a request is decided one way everywhere.
 */
export function OpenRequestDialog({ requestId, onClose }: { requestId: number | null; onClose: () => void }) {
  const { data: request } = useAttendanceRequest(requestId);
  const { askApprove, askReject, dialogs } = useRequestDecision(onClose);
  const row = requestId !== null && request?.id === requestId ? request : null;
  return (
    <>
      <AttendanceRequestDetailDialog row={row} rows={row ? [row] : []} onNavigate={() => undefined} onClose={onClose}
        onApprove={(shown) => askApprove(shown.id, shown.kind)} onReject={(shown) => askReject(shown.id, shown.kind)} />
      {dialogs}
    </>
  );
}
