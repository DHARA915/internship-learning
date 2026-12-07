import { useWorkTypeRequestComments, useWorkTypeRequestMutations } from '@/hooks/queries/employee/useWorkTypeRequests';
import type { WorkTypeRequest } from '../types/workTypeRequest.types';
import { RequestComments } from './RequestComments';

/** Horilla work type request "Comments" drawer. */
export function WorkTypeRequestComments({ row, onClose }: { row: WorkTypeRequest | null; onClose: () => void }) {
  const comments = useWorkTypeRequestComments(row?.id ?? null);
  const { comment } = useWorkTypeRequestMutations();
  return (
    <RequestComments open={!!row} emptyTitle="No Comments have been added for this Work type request" comments={comments.data} loading={comments.isLoading}
      adding={comment.isPending} readOnly={!!row && !row.can.comment} onClose={onClose}
      onAdd={(text) => comment.mutateAsync({ id: row!.id, comment: text }).then(() => comments.refetch())} />
  );
}
