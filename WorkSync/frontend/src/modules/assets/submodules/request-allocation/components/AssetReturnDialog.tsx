import { useEffect } from 'react';
import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { CONDITION_OPTIONS, IMAGE_FILE_ACCEPT, IMAGE_FILE_MAX_BYTES, IMAGE_FILE_TYPES } from '../constants/requestAllocation.status';
import { returnSchema, type ReturnValues } from '../schemas/requestAllocation.schema';
import type { MyAsset } from '../types/requestAllocation.types';

export type AssetReturnTarget = { mode: 'return'; row: MyAsset } | { mode: 'edit'; row: MyAsset } | null;

const today = () => new Date().toLocaleDateString('en-CA');
const EMPTY: ReturnValues = { return_condition: '', return_date: '', note: '', image: [], keep_saved_image: true };

/** Return the asset received (asset and serial number are shown, not asked), or change a return HR has not decided yet. */
export function AssetReturnDialog({ target, onClose }: { target: AssetReturnTarget; onClose: () => void }) {
  const mutations = useRequestAllocationMutations();
  const busy = mutations.giveBack.isPending || mutations.changeReturn.isPending;
  const row = target?.row;
  const saved = target?.mode === 'edit' ? target.row.return : null;
  const assignedAt = row?.allocation?.assigned_at ?? '';
  const { control, handleSubmit, reset, setError, setValue, watch, applyDraft, clearDraft } = useDraftForm<ReturnValues>({ defaultValues: EMPTY, resolver: (values, context, options) => zodResolver(returnSchema(today(), assignedAt))(values, context, options) }, { key: row && !saved ? `asset-return:${row.id}` : null, omit: ['image'] });
  const keepSaved = watch('keep_saved_image');

  useEffect(() => {
    if (!target) return;
    reset(target.mode === 'edit' && target.row.return
      ? { return_condition: target.row.return.return_condition, return_date: target.row.return.return_date, note: target.row.return.note ?? '', image: [], keep_saved_image: true }
      : applyDraft({ ...EMPTY, return_date: today() }));
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!target || !row) return null;

  const submit = handleSubmit((values) => {
    const body = { return_condition: values.return_condition as 'healthy', return_date: values.return_date, note: values.note.trim(), ...(saved && !values.keep_saved_image ? { remove_image: true } : {}) };
    const file = values.image[0] ?? null;
    const done = (message: string) => ({ onSuccess: () => { toast.success(message); if (!saved) clearDraft(); onClose(); }, onError: (error: Error) => { setServerErrors(error, setError); toast.error(error.message); } });
    if (saved) mutations.changeReturn.mutate({ id: row.id, body, file }, done('Return updated.'));
    else mutations.giveBack.mutate({ id: row.id, body, file }, done('Return sent. HR will check it.'));
  });
  const savedImage = saved?.image_url && keepSaved ? [{ id: saved.id, name: 'Condition photo', url: saved.image_url }] : [];

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={saved ? 'Update Return' : 'Return Asset'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : saved ? 'Save' : 'Return'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="sm:col-span-2">
            <p className="text-xs text-text-soft">Asset</p>
            <p className="text-sm font-medium">{row.allocation?.asset_name ?? row.category_name} · {row.allocation?.serial_no}</p>
          </div>
          <ControlledField control={control} name="return_condition" type="select" id="rt-condition" label="Return Status" required placeholder="Choose the condition" options={CONDITION_OPTIONS} />
          <ControlledField control={control} name="return_date" type="date" id="rt-date" label="Return Date" required min={assignedAt || undefined} max={today()} />
          <ControlledField control={control} name="note" type="textarea" id="rt-note" label="Note" rows={3} maxLength={1000} className="sm:col-span-2" />
          <Controller control={control} name="image" render={({ field, fieldState }) => (
            <FieldWrapper id="rt-image" label="Condition Image" error={fieldState.error?.message} className="sm:col-span-2">
              <FileDrop id="rt-image" files={field.value} onChange={(picked) => field.onChange(picked.slice(0, 1))} saved={savedImage} onRemoveSaved={() => setValue('keep_saved_image', false)}
                types={IMAGE_FILE_TYPES} accept={IMAGE_FILE_ACCEPT} maxBytes={IMAGE_FILE_MAX_BYTES} maxFiles={1} invalid={!!fieldState.error} />
            </FieldWrapper>
          )} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
