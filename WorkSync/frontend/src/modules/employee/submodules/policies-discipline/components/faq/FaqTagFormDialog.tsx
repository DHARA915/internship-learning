import { toast } from 'sonner';
import { SettingsFormDialog, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { useFaqMutations } from '@/hooks/queries/employee/useFaq';
import type { FaqTag } from '../../types/faq.types';

const FIELDS: SettingsField[] = [
  { name: 'name', label: 'Title', type: 'text', required: true, maxLength: 50, placeholder: 'Title' },
  { name: 'color', label: 'Color', type: 'color', required: true },
];
const DEFAULT_COLOR = '#000000';

interface Props {
  /** null = closed, 'new' = create, a tag = edit it. */
  target: 'new' | FaqTag | null;
  onClose: () => void;
  /** Title to start a new tag with (typed in the FAQ form's Tags list). */
  initialName?: string;
  /** Shows "Save And Add Another" when creating (Settings list; not from the FAQ form). */
  allowAddAnother?: boolean;
  /** Gets the saved tag (the FAQ form ticks a new one). */
  onSaved?: (tag: FaqTag) => void;
}

/** Horilla "Create Ticket Tag": Title and Color. Used by Settings → FAQ Tags and the FAQ form's "Create Tags". */
export function FaqTagFormDialog({ target, onClose, initialName = '', allowAddAnother, onSaved }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { saveTag } = useFaqMutations();
  const initial = (): SettingsValues => ({ name: editing?.name ?? initialName, color: editing?.color ?? DEFAULT_COLOR });

  const submit = async (values: SettingsValues) => {
    const tag = await saveTag.mutateAsync({ id: editing?.id, input: { name: String(values.name).trim(), color: String(values.color) } });
    toast.success(editing ? 'Tag updated successfully.' : 'Tag created successfully.');
    onSaved?.(tag);
  };

  return (
    <SettingsFormDialog open={!!target} onClose={onClose} resetKey={editing ? String(editing.id) : `new-${initialName}`} idPrefix="faq-tag"
      title={editing ? 'Update FAQ Tag' : 'Create FAQ Tag'} fields={FIELDS} initialValues={initial()} onSubmit={submit}
      onAddAnother={!editing && allowAddAnother ? () => ({ name: '', color: DEFAULT_COLOR }) : undefined} />
  );
}
