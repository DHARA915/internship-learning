import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { MessageSquare } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime } from '@/utils/date';
import { useShiftRequestComments, useShiftRequestMutations } from '@/hooks/queries/employee/useShiftRequests';
import type { ShiftRequest } from '../types/shiftRequest.types';

/** Horilla shift request "Comments" drawer: Add Comments, then the comments newest first. */
export function ShiftRequestComments({ row, onClose }: { row: ShiftRequest | null; onClose: () => void }) {
  const comments = useShiftRequestComments(row?.id ?? null);
  const { comment } = useShiftRequestMutations();
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const add = () => {
    const value = text.trim();
    if (!row) return;
    if (!value) { toast.info('Write a comment first.'); input.current?.focus(); return; }
    comment.mutateAsync({ id: row.id, comment: value })
      .then(() => { setText(''); void comments.refetch(); toast.success('Comment added.'); })
      .catch((e: Error) => toast.error(e.message));
  };

  return (
    <Sheet open={!!row} onOpenChange={(o) => { if (!o) { setText(''); onClose(); } }}>
      <SheetContent title="Comments" className="z-[75]">
        <form className="flex gap-2 px-5" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input ref={input} autoFocus aria-label="Add Comments" placeholder="Write a comment…" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
            className="h-[38px] min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20" />
          <Button type="submit" disabled={comment.isPending}>{comment.isPending ? 'Adding…' : 'Add'}</Button>
        </form>
        <div className="mt-4 flex flex-col gap-3 px-5 pb-5">
          {comments.data?.length
            ? comments.data.map((c) => (
              <div key={c.id} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2">
                  <Avatar size="xs" alt={c.user_name ?? 'User'} name={c.user_name ?? '?'} />
                  <span className="text-xs font-semibold">{c.user_name ?? 'Deleted user'}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground">{formatDateTime(c.created_at)}</span>
                </div>
                <p className="mt-2 text-xs break-words whitespace-pre-wrap text-text-soft">{c.comment}</p>
              </div>
            ))
            : !comments.isLoading && <EmptyState icon={MessageSquare} title="No Comments have been added for this Shift request">
              <p className="text-xs text-muted-foreground">Type your comment in the box above and click Add.</p>
            </EmptyState>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
