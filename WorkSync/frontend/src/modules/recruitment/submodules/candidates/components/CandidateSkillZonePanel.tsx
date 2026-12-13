import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useCandidateSkillZoneMutations, useCandidateSkillZones } from '@/hooks/queries/recruitment/useCandidates';
import { formatDateTime } from '@/utils/date';
import type { CandidateSkillZone } from '../types/candidate.types';
import { CandidateSkillZoneFormDialog } from './CandidateSkillZoneFormDialog';

const COLUMNS: DataTableColumn<CandidateSkillZone>[] = [
  { key: 'reason', header: 'Reason', width: 220, text: (entry) => entry.reason ?? '-' },
  { key: 'added_by', header: 'Added By', width: 150, text: (entry) => entry.added_by_name ?? '-' },
  { key: 'added_on', header: 'Added On', width: 160, text: (entry) => formatDateTime(entry.added_on) },
];

interface Props { candidateId: number; canEdit: boolean }

/** Skill zone pools this candidate has been kept in, for later roles. */
export function CandidateSkillZonePanel({ candidateId, canEdit }: Props) {
  const entries = useCandidateSkillZones(candidateId);
  const { remove } = useCandidateSkillZoneMutations(candidateId);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CandidateSkillZone | null>(null);
  const rows = entries.data ?? [];

  const removeEntry = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Removed from the skill zone.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  return (
    <ListPage<CandidateSkillZone>
      title="Skill Zone" embedded summary={<h3 className="mb-2 text-sm font-semibold">Skill Zone ({rows.length})</h3>}
      createLabel="Add To Skill Zone" onCreate={canEdit ? () => setAdding(true) : undefined}
      rows={rows} loading={entries.isPending} error={entries.isError ? (entries.error as Error) : null} onRetry={() => void entries.refetch()}
      primaryColumn={{ key: 'skill_zone_name', header: 'Skill Zone', width: 180, text: (entry) => entry.skill_zone_name }} columns={COLUMNS}
      emptyTitle="Not kept in any skill zone."
      rowActions={canEdit ? (entry) => <RowActionButton tone="danger" label="Remove from skill zone" onClick={() => setDeleting(entry)}><Trash2 /></RowActionButton> : undefined}
    >
      <CandidateSkillZoneFormDialog candidateId={candidateId} open={adding} onClose={() => setAdding(false)} />
      <ActionDialog open={!!deleting} confirmLabel="Remove" busy={remove.isPending} onConfirm={removeEntry} onOpenChange={(open) => !open && setDeleting(null)}
        message="Are you sure you want to remove this candidate from the skill zone? This cannot be undone." />
    </ListPage>
  );
}
