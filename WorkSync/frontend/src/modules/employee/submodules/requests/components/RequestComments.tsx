import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Lock, MessageSquare } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { ControlledField } from '@/components/common/form-field';
import { formatDateTime } from '@/utils/date';

const commentSchema = z.object({ comment: z.string().trim().min(1, 'Write a comment first.') });
type CommentValues = z.infer<typeof commentSchema>;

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
  const { control, handleSubmit, reset, setFocus } = useForm<CommentValues>({ resolver: zodResolver(commentSchema), defaultValues: { comment: '' } });

  const add = handleSubmit(
    (values) => { onAdd(values.comment).then(() => { reset({ comment: '' }); toast.success('Comment added.'); }).catch((error: Error) => toast.error(error.message)); },
    () => { toast.info('Write a comment first.'); setFocus('comment'); },
  );

  return (
    <Sheet open={open} onOpenChange={(currentOpen) => { if (!currentOpen) { reset({ comment: '' }); onClose(); } }}>
      {/* Above the details dialog, so it can be written in while the details stay open. */}
      <SheetContent title="Comments" className="z-[75]">
        {readOnly ? (
          <p className="mx-5 flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-text-soft">
            <Lock className="size-3.5 shrink-0" /> This request is closed (rejected). Its comments can be viewed but no new comments can be added.
          </p>
        ) : (
          <form className="flex gap-2 px-5" noValidate onSubmit={(event) => { event.preventDefault(); void add(); }}>
            <ControlledField control={control} name="comment" type="text" aria-label="Add Comments" placeholder="Write a comment…" maxLength={1000} autoFocus showError={false} className="min-w-0 flex-1" />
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
