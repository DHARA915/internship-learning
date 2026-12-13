import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useCandidateNoteMutations, useCandidateNotes } from '@/hooks/queries/recruitment/useCandidates';
import { formatDateTime } from '@/utils/date';
import type { CandidateNote } from '../types/candidate.types';
import { CandidateNoteFormDialog } from './CandidateNoteFormDialog';

const COLUMNS: DataTableColumn<CandidateNote>[] = [
  { key: 'added_by', header: 'Added By', width: 150, text: (note) => note.created_by_name ?? '-' },
  { key: 'added_on', header: 'Added On', width: 160, text: (note) => formatDateTime(note.created_at) },
];

interface Props { candidateId: number; canEdit: boolean }

/** Free-text notes HR keeps on a candidate (interview impressions, follow-ups). */
export function CandidateNotesPanel({ candidateId, canEdit }: Props) {
  const notes = useCandidateNotes(candidateId);
  const { remove } = useCandidateNoteMutations(candidateId);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CandidateNote | null>(null);
  const rows = notes.data ?? [];

  const removeNote = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Note deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  return (
    <ListPage<CandidateNote>
      title="Notes" embedded summary={<h3 className="mb-2 text-sm font-semibold">Notes ({rows.length})</h3>}
      createLabel="Add Note" onCreate={canEdit ? () => setAdding(true) : undefined}
      rows={rows} loading={notes.isPending} error={notes.isError ? (notes.error as Error) : null} onRetry={() => void notes.refetch()}
      primaryColumn={{ key: 'description', header: 'Note', width: 280, text: (note) => note.description }} columns={COLUMNS}
      emptyTitle="No notes yet."
      rowActions={canEdit ? (note) => <RowActionButton tone="danger" label="Delete note" onClick={() => setDeleting(note)}><Trash2 /></RowActionButton> : undefined}
    >
      <CandidateNoteFormDialog candidateId={candidateId} open={adding} onClose={() => setAdding(false)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeNote} onOpenChange={(open) => !open && setDeleting(null)}
        message="Are you sure you want to delete this note? This cannot be undone." />
    </ListPage>
  );
}
