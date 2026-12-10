import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { useAttendanceRequestMutations } from '@/hooks/queries/attendance/useAttendanceRequests';
import { RejectDialog } from '@/components/common/RejectDialog';
import type { RequestKind } from '../types/request.types';

export const APPROVE_MESSAGE: Record<RequestKind, string> = {
  attendance: 'Are you sure you want to approve this request? The check-in / check-out is changed and the day becomes Confirmed.',
  confirmation: 'Are you sure you want to approve this request? The day becomes Confirmed.',
  overtime: 'Are you sure you want to approve this overtime request? The approved hours are saved on the day.',
};

type Pending = { id: number; kind: RequestKind; decision: 'approve' | 'reject' } | null;

/**
 * Approve or reject ONE request with the same steps everywhere (an icon in a list, the details window): "Are you sure?" to approve, the reason and
 * then "Are you sure?" to reject. Render `dialogs` once in the page; call `askApprove` / `askReject` from the icons.
 */
export function useRequestDecision(onDecided?: () => void): { askApprove: (id: number, kind: RequestKind) => void; askReject: (id: number, kind: RequestKind) => void; dialogs: ReactNode } {
  const mutations = useAttendanceRequestMutations();
  const [pending, setPending] = useState<Pending>(null);
  const noun = pending?.kind === 'overtime' ? 'Overtime request' : 'Request';
  const close = () => setPending(null);
  const send = (decision: 'approve' | 'reject', reason?: string) => pending && mutations.decide.mutate({ id: pending.id, decision, reason }, {
    onSuccess: () => { toast.success(`${noun} ${decision === 'approve' ? 'approved' : 'rejected'}.`); onDecided?.(); },
    onError: (error: Error) => toast.error(error.message),
    onSettled: close,
  });
  const dialogs = (
    <>
      <ConfirmDialog open={pending?.decision === 'approve'} message={pending ? APPROVE_MESSAGE[pending.kind] : ''} confirmLabel="Yes, Approve" busy={mutations.decide.isPending}
        onConfirm={() => send('approve')} onOpenChange={(open) => !open && close()} />
      <RejectDialog open={pending?.decision === 'reject'} count={1} busy={mutations.decide.isPending} onSubmit={(reason) => send('reject', reason)} onClose={close} />
    </>
  );
  return { askApprove: (id, kind) => setPending({ id, kind, decision: 'approve' }), askReject: (id, kind) => setPending({ id, kind, decision: 'reject' }), dialogs };
}
