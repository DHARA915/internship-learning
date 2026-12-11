import { toast } from 'sonner';
import { SettingsFormDialog, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { useAssetBatchMutations } from '@/hooks/queries/assets/useAssetBatches';
import type { AssetBatch } from '../types/assetBatch.types';

const FIELDS: SettingsField[] = [
  { name: 'batch_number', label: 'Batch Number', type: 'text', required: true, maxLength: 50, placeholder: 'BATCH-2026-04' },
  { name: 'description', label: 'Description', type: 'text', maxLength: 500, wide: true, placeholder: 'What was bought, and when' },
];
const EMPTY: SettingsValues = { batch_number: '', description: '' };

interface Props {
  /** null = closed, 'new' = create, a batch = edit it. */
  target: 'new' | AssetBatch | null;
  onClose: () => void;
  /** Batch number to start a new batch with (typed in the Create Asset form's batch list). */
  initialNumber?: string;
  /** Shows "Save And Add Another" when creating (the Asset Batches list; not from the Create Asset form). */
  allowAddAnother?: boolean;
  /** Gets the saved batch (the Create Asset form picks a new one). */
  onSaved?: (batch: AssetBatch) => void;
}

/** Create / update an asset batch. Used by Assets → Asset Batches and by the Create Asset form's "+ Create batch" option. */
export function AssetBatchFormDialog({ target, onClose, initialNumber = '', allowAddAnother, onSaved }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { create, update } = useAssetBatchMutations();
  const initial = (): SettingsValues => ({ batch_number: editing?.batch_number ?? initialNumber, description: editing?.description ?? '' });

  const submit = async (values: SettingsValues) => {
    const body = { batch_number: String(values.batch_number).trim(), description: String(values.description).trim() || null };
    const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
    toast.success(editing ? `Batch "${saved.batch_number}" updated.` : `Batch "${saved.batch_number}" created.`);
    onSaved?.(saved);
  };

  return (
    <SettingsFormDialog open={!!target} onClose={onClose} resetKey={editing ? String(editing.id) : `new-${initialNumber}`} idPrefix="asset-batch"
      title={editing ? 'Update Asset Batch' : 'Create Asset Batch'} fields={FIELDS} initialValues={initial()} onSubmit={submit}
      onAddAnother={!editing && allowAddAnother ? () => EMPTY : undefined} />
  );
}
