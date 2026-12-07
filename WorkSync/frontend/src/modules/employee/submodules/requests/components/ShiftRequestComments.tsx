import { useShiftRequestComments, useShiftRequestMutations } from '@/hooks/queries/employee/useShiftRequests';
import type { ShiftRequest } from '../types/shiftRequest.types';
import { RequestComments } from './RequestComments';

/** Horilla shift request "Comments" drawer. */
export function ShiftRequestComments({ row, onClose }: { row: ShiftRequest | null; onClose: () => void }) {
  const comments = useShiftRequestComments(row?.id ?? null);
  const { comment } = useShiftRequestMutations();
  return (
    <RequestComments open={!!row} emptyTitle="No Comments have been added for this Shift request" comments={comments.data} loading={comments.isLoading}
      adding={comment.isPending} readOnly={!!row && !row.can.comment} onClose={onClose}
      onAdd={(text) => comment.mutateAsync({ id: row!.id, comment: text }).then(() => comments.refetch())} />
  );
}
