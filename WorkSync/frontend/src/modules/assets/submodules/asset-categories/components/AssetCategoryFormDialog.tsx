import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useAssetCategoryMutations } from '@/hooks/queries/assets/useAssetCategories';
import { assetCategorySchema, type AssetCategoryValues } from '../schemas/assetCategory.schema';
import type { AssetCategory } from '../types/assetCategory.types';

const EMPTY: AssetCategoryValues = { name: '', description: '' };

interface Props {
  /** null = closed, 'new' = create, a category = edit it. */
  target: 'new' | AssetCategory | null;
  onClose: () => void;
  /** Name to start a new category with (typed in the Create Asset form's category list). */
  initialName?: string;
  /** Shows "Save And Add Another" when creating (the Settings list; not from the Create Asset form). */
  allowAddAnother?: boolean;
  /** Gets the saved category (the Create Asset form picks a new one). */
  onSaved?: (category: AssetCategory) => void;
}

/** Create / update an asset category. Used by Settings → Asset Categories and by the Create Asset form's "+ Create category" option. */
export function AssetCategoryFormDialog({ target, onClose, initialName = '', allowAddAnother, onSaved }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { create, update } = useAssetCategoryMutations();
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<AssetCategoryValues>({ resolver: zodResolver(assetCategorySchema), defaultValues: EMPTY }, { key: target === 'new' ? 'asset-category' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, description: editing.description ?? '' } : applyDraft({ name: initialName, description: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim(), description: values.description.trim() || null };
      const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
      toast.success(editing ? `Category "${saved.name}" updated.` : `Category "${saved.name}" created.`);
      if (!editing) clearDraft();
      onSaved?.(saved);
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the category');
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Asset Category' : 'Create Asset Category'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" id="asset-category-name" type="text" label="Category Name" placeholder="Laptop" required maxLength={100} />
            <ControlledField control={control} name="description" id="asset-category-description" type="text" label="Description" placeholder="What kind of assets belong here" maxLength={500} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
