import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Lock, MessageSquare } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime } from '@/utils/date';

export interface RequestComment { id: number; comment: string; user_name: string | null; created_at: string }

interface Props {
  open: boolean;
  /** Shown when there are no comments yet, e.g. "No Comments have been added for this Shift request". */
  emptyTitle: string;
  comments: RequestComment[] | undefined;
  loading: boolean;
  adding: boolean;
  /** Saves the comment; resolves once saved. */
  onAdd: (comment: string) => Promise<unknown>;
  /** Closed request (rejected): the comments can be read, not added to. */
  readOnly?: boolean;
  onClose: () => void;
}

/**
 * Horilla request "Comments" drawer (shift and work type requests): Add Comments, then the comments newest first.
 * A rejected request's comments are view only.
 */
export function RequestComments({ open, emptyTitle, comments, loading, adding, onAdd, readOnly = false, onClose }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const add = () => {
    const value = text.trim();
    if (!value) { toast.info('Write a comment first.'); input.current?.focus(); return; }
    onAdd(value).then(() => { setText(''); toast.success('Comment added.'); }).catch((error: Error) => toast.error(error.message));
  };

  return (
    <Sheet open={open} onOpenChange={(currentOpen) => { if (!currentOpen) { setText(''); onClose(); } }}>
      {/* Above the details dialog, so it can be written in while the details stay open. */}
      <SheetContent title="Comments" className="z-[75]">
        {readOnly ? (
          <p className="mx-5 flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-text-soft">
            <Lock className="size-3.5 shrink-0" /> This request is closed (rejected). Its comments can be viewed but no new comments can be added.
          </p>
        ) : (
          <form className="flex gap-2 px-5" onSubmit={(event) => { event.preventDefault(); add(); }}>
            <input ref={input} autoFocus aria-label="Add Comments" placeholder="Write a comment…" maxLength={1000} value={text} onChange={(event) => setText(event.target.value)}
              className="h-[38px] min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20" />
            <Button type="submit" disabled={adding}>{adding ? 'Adding…' : 'Add'}</Button>
          </form>
        )}
        <div className="mt-4 flex flex-col gap-3 px-5 pb-5">
          {comments?.length
            ? comments.map((comment) => (
              <div key={comment.id} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2">
                  <Avatar size="xs" alt={comment.user_name ?? 'User'} name={comment.user_name ?? '?'} />
                  <span className="text-xs font-semibold">{comment.user_name ?? 'Deleted user'}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground">{formatDateTime(comment.created_at)}</span>
                </div>
                <p className="mt-2 text-xs break-words whitespace-pre-wrap text-text-soft">{comment.comment}</p>
              </div>
            ))
            : !loading && <EmptyState icon={MessageSquare} title={emptyTitle}>
              {!readOnly && <p className="text-xs text-muted-foreground">Type your comment in the box above and click Add.</p>}
            </EmptyState>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
