import { toast } from 'sonner';
import { SettingsFormDialog, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { useAssetCategoryMutations } from '@/hooks/queries/assets/useAssetCategories';
import type { AssetCategory } from '../types/assetCategory.types';

const FIELDS: SettingsField[] = [
  { name: 'name', label: 'Category Name', type: 'text', required: true, maxLength: 100, placeholder: 'Laptop' },
  { name: 'description', label: 'Description', type: 'text', maxLength: 500, wide: true, placeholder: 'What kind of assets belong here' },
];
const EMPTY: SettingsValues = { name: '', description: '' };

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
  const initial = (): SettingsValues => ({ name: editing?.name ?? initialName, description: editing?.description ?? '' });

  const submit = async (values: SettingsValues) => {
    const body = { name: String(values.name).trim(), description: String(values.description).trim() || null };
    const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
    toast.success(editing ? `Category "${saved.name}" updated.` : `Category "${saved.name}" created.`);
    onSaved?.(saved);
  };

  return (
    <SettingsFormDialog open={!!target} onClose={onClose} resetKey={editing ? String(editing.id) : `new-${initialName}`} idPrefix="asset-category"
      title={editing ? 'Update Asset Category' : 'Create Asset Category'} fields={FIELDS} initialValues={initial()} onSubmit={submit}
      onAddAnother={!editing && allowAddAnother ? () => EMPTY : undefined} />
  );
}
