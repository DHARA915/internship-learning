import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { ControlledField } from '@/components/common/form-field';
import { toast } from 'sonner';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { LoaderCircle, NotebookPen, Send, Trash2 } from 'lucide-react';
import { formatDateTime } from '@/utils/date';
import { useEmployeeNotes, useNoteMutations } from '@/hooks/queries/employee/useEmployeeProfile';
import { Avatar } from '@/components/ui/avatar';
import { ActionDialog } from '@/components/common/ActionDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { noteSchema, type NoteValues } from '../../schemas/profile.schema';

const MAX = 2000;

/** Note tab: "<name>'s Notes" — write a note (Enter sends, Shift+Enter new line), newest first, delete with confirm. */
export function NotesTab({ employeeId, name }: { employeeId: number; name: string }) {
  const { data: notes, isPending } = useEmployeeNotes(employeeId);
  const mutations = useNoteMutations(employeeId);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const { control, handleSubmit, reset, formState: { errors } } = useForm<NoteValues>({ resolver: zodResolver(noteSchema), defaultValues: { note: '' } });
  const { reaches } = usePermission();
  const canAdd = reaches(PERMISSIONS.note.create, employeeId);
  const canDelete = reaches(PERMISSIONS.note.delete, employeeId);
  const error = errors.note?.message;

  const submit = handleSubmit((values) => {
    mutations.add.mutate(values.note, {
      onSuccess: () => { reset({ note: '' }); toast.success('Note added successfully.'); },
      onError: (err) => toast.error(err.message),
    });
  });

  return (
    <div className="space-y-4">
      <h2 className="text-[15px] font-semibold">{name}&apos;s Notes</h2>
      {canAdd && <form onSubmit={(event) => { event.preventDefault(); void submit(); }} noValidate>
        <div className={`flex items-end gap-2 rounded-full border bg-muted px-4 py-1.5 focus-within:border-primary-hover ${error ? 'border-destructive' : 'border-transparent'}`}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && event.target instanceof HTMLTextAreaElement) { event.preventDefault(); void submit(); } }}>
          <ControlledField control={control} name="note" type="textarea" aria-label="Write your note" placeholder="Write your note here..." rows={1} maxLength={MAX} showError={false} className="flex-1"
            inputClassName="max-h-32 min-h-7 resize-none border-0 bg-transparent px-0 py-1 text-[13px] field-sizing-content" />
          <Button type="submit" variant="ghost" size="iconSm" aria-label="Add note" disabled={mutations.add.isPending} className="text-primary hover:bg-transparent hover:text-primary-hover disabled:opacity-50">
            {mutations.add.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
        {error && <p role="alert" className="mt-1 px-4 text-xs text-destructive">{error}</p>}
      </form>}

      {isPending ? <PageLoader inline /> : !notes?.length ? (
        <EmptyState icon={NotebookPen} title="No notes have been added for this employee" />
      ) : (
        <ul aria-label="Notes" className="space-y-3">
          {notes.map((note) => (
            <li key={note.id} className="group flex gap-3 rounded-lg border border-border p-3">
              <Avatar size="sm" alt={note.created_by_name ?? ''} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <span className="font-semibold">{note.created_by_name ?? 'Unknown'}</span>
                  <span className="text-muted-foreground">{formatDateTime(note.created_at)}</span>
                </div>
                <p className="mt-1 text-[13px] break-words whitespace-pre-wrap">{note.description}</p>
              </div>
              {canDelete && <Button variant="ghost" size="iconSm" aria-label="Delete note" onClick={() => setConfirmId(note.id)}
                className="text-muted-foreground opacity-60 hover:bg-danger-soft hover:text-destructive group-hover:opacity-100">
                <Trash2 className="size-3.5" />
              </Button>}
            </li>
          ))}
        </ul>
      )}
      <ActionDialog open={confirmId !== null} onOpenChange={(open) => !open && setConfirmId(null)} busy={mutations.remove.isPending} confirmLabel="Delete"
        message="Do you want to delete this note?"
        onConfirm={() => confirmId !== null && mutations.remove.mutate(confirmId, {
          onSuccess: () => { toast.success('Note deleted successfully.'); setConfirmId(null); },
          onError: (err) => { toast.error(err.message); setConfirmId(null); },
        })} />
    </div>
  );
}
