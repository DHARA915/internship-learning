import { useMemo, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useAssetBatches } from '@/hooks/queries/assets/useAssetBatches';
import { useAssetCategories } from '@/hooks/queries/assets/useAssetCategories';
import { useAssetMutations, useAssetPreview } from '@/hooks/queries/assets/useAssets';
import { AssetBatchFormDialog } from '../../asset-batches/components/AssetBatchFormDialog';
import { AssetCategoryFormDialog } from '../../asset-categories/components/AssetCategoryFormDialog';
import { assetSchema, type AssetValues } from '../schemas/asset.schema';
import type { Asset } from '../types/asset.types';

export type AssetFormTarget = { mode: 'create' } | { mode: 'edit'; asset: Asset } | null;

const EMPTY: AssetValues = { name: '', serial_start: '', quantity: '1', purchase_date: '', cost_per_item: '', category_id: '', batch_id: '', warranty_expiry: '', description: '' };
const valuesOf = (asset: Asset): AssetValues => ({
  name: asset.name, serial_start: asset.serial_start, quantity: String(asset.total), purchase_date: asset.purchase_date, cost_per_item: String(asset.cost_per_item),
  category_id: String(asset.category_id), batch_id: String(asset.batch_id), warranty_expiry: asset.warranty_expiry ?? '', description: asset.description ?? '',
});
const today = () => new Date().toLocaleDateString('en-CA');

/** Create and edit an asset. Creating also makes its items: the serial series (LAP-001, LAP-002 ...) times the quantity. The category and batch lists end with "Create new". */
export function AssetFormDialog({ target, onClose }: { target: AssetFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.asset.id : 'create'} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<AssetFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.asset : null;
  const resolver = useMemo(() => zodResolver(assetSchema(editing ? 'edit' : 'create', today())), [editing]);
  const { control, handleSubmit, setError, setValue, clearDraft } = useDraftForm<AssetValues>({ resolver, defaultValues: editing ? valuesOf(editing) : EMPTY }, { key: editing ? null : 'asset' });
  const mutations = useAssetMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const categories = useAssetCategories();
  const batches = useAssetBatches();
  const [adding, setAdding] = useState<{ kind: 'category' | 'batch'; text: string } | null>(null);

  const serialStart = useDebounce(useWatch({ control, name: 'serial_start' }).trim(), 300);
  const quantityText = useDebounce(useWatch({ control, name: 'quantity' }), 300);
  const quantity = Number(quantityText);
  const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 500;
  const preview = useAssetPreview({ serial_start: serialStart, quantity: validQuantity ? quantity : 1 }, !editing && serialStart !== '' && validQuantity);
  const clash = preview.data?.clashes[0];
  const clashText = clash ? `Serial ${clash.serial_no} already exists (${clash.asset_name})${preview.data!.clashes.length > 1 ? `, and ${preview.data!.clashes.length - 1} more` : ''}. Start the series at a number that is free.` : undefined;
  const seriesText = !editing && preview.data?.first && !clash ? `${preview.data.count === 1 ? `Creates 1 item: ${preview.data.first}` : `Creates ${preview.data.count} items: ${preview.data.first} to ${preview.data.last}`}` : undefined;

  const submit = handleSubmit((values) => {
    const body = {
      name: values.name.trim(), purchase_date: values.purchase_date, cost_per_item: Number(values.cost_per_item), category_id: Number(values.category_id), batch_id: Number(values.batch_id),
      warranty_expiry: values.warranty_expiry || null, description: values.description.trim() || null,
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success(`Asset "${body.name}" updated.`); onClose(); }, onError: fail });
    else {
      mutations.create.mutate({ ...body, serial_start: values.serial_start.trim(), quantity: Number(values.quantity) }, {
        onSuccess: (created) => { toast.success(`Asset "${created.name}" created with ${created.total} ${created.total === 1 ? 'item' : 'items'}.`); clearDraft(); onClose(); }, onError: fail,
      });
    }
  });

  const options = (rows: { id: number; label: string }[] | undefined) => (rows ?? []).map((row) => ({ value: String(row.id), label: row.label }));

  return (
    <DialogContent size="lg" title={editing ? 'Update Asset' : 'Create Asset'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="name" type="text" label="Asset Name" required maxLength={150} placeholder="Dell Latitude 5440" className="sm:col-span-2" />
        {!editing && <ControlledField control={control} name="serial_start" type="text" label="Serial Number (first)" required maxLength={60} placeholder="LAP-001" fallbackError={clashText}
          help="The first serial number. A number at the end is counted up for each item (LAP-001, LAP-002 ...). A start with no number gets 1, 2, 3 added (LAP1, LAP2 ...)." />}
        {!editing && <ControlledField control={control} name="quantity" type="number" label="Quantity" required placeholder="10" helperText={seriesText} />}
        <ControlledField control={control} name="purchase_date" type="date" label="Purchase Date" required />
        <ControlledField control={control} name="cost_per_item" type="number" label="Cost (per item)" required placeholder="950.00" />
        <ControlledField control={control} name="category_id" type="select" label="Category" required placeholder="Select category" options={options(categories.data?.map((category) => ({ id: category.id, label: category.name })))}
          createLabel="Create category" onCreate={(text) => setAdding({ kind: 'category', text })} />
        <ControlledField control={control} name="batch_id" type="select" label="Batch Number" required placeholder="Select batch" options={options(batches.data?.map((batch) => ({ id: batch.id, label: batch.batch_number })))}
          createLabel="Create batch" onCreate={(text) => setAdding({ kind: 'batch', text })} />
        <ControlledField control={control} name="warranty_expiry" type="date" label="Warranty Expiry Date" help="Leave empty when there is no warranty to track." />
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={1000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
      <AssetCategoryFormDialog target={adding?.kind === 'category' ? 'new' : null} initialName={adding?.text} onClose={() => setAdding(null)}
        onSaved={(category) => setValue('category_id', String(category.id), { shouldValidate: true })} />
      <AssetBatchFormDialog target={adding?.kind === 'batch' ? 'new' : null} initialNumber={adding?.text} onClose={() => setAdding(null)}
        onSaved={(batch) => setValue('batch_id', String(batch.id), { shouldValidate: true })} />
    </DialogContent>
  );
}
