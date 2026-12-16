import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useAssetBatchMutations } from '@/hooks/queries/assets/useAssetBatches';
import { assetBatchSchema, type AssetBatchValues } from '../schemas/assetBatch.schema';
import type { AssetBatch } from '../types/assetBatch.types';

const EMPTY: AssetBatchValues = { batch_number: '', description: '' };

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
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<AssetBatchValues>({ resolver: zodResolver(assetBatchSchema), defaultValues: EMPTY }, { key: target === 'new' ? 'asset-batch' : null });

  useEffect(() => {
    if (target) reset(editing ? { batch_number: editing.batch_number, description: editing.description ?? '' } : applyDraft({ batch_number: initialNumber, description: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { batch_number: values.batch_number.trim(), description: values.description.trim() || null };
      const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
      toast.success(editing ? `Batch "${saved.batch_number}" updated.` : `Batch "${saved.batch_number}" created.`);
      if (!editing) clearDraft();
      onSaved?.(saved);
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the batch');
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Asset Batch' : 'Create Asset Batch'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="batch_number" id="asset-batch-number" type="text" label="Batch Number" placeholder="BATCH-2026-04" required maxLength={50} />
            <ControlledField control={control} name="description" id="asset-batch-description" type="text" label="Description" placeholder="What was bought, and when" maxLength={500} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
