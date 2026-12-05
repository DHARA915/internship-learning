import { useMemo } from 'react';
import { toast } from 'sonner';
import { useCreateLookup } from '@/hooks/queries/employee/useEmployees';
import { SettingsFormDialog, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import type { ComboboxOption } from '@/components/ui/combobox';
import type { LookupType } from '../types/employee.types';

/** What the "Create New …" option creates; `parent` is asked for when the type belongs to another (Position → Department). */
export interface LookupTarget {
  type: LookupType;
  label: string;
  parent?: { label: string; options: ComboboxOption[]; value?: string };
}

interface Props {
  target: LookupTarget | null;
  initialName?: string;
  onClose: () => void;
  onCreated: (id: string, parentId?: string) => void;
}

/** Horilla "Create Work Type" modal: one required name (+ parent), Save selects the new value in the form. Built on the common SettingsFormDialog. */
export function CreateLookupDialog({ target, initialName = '', onClose, onCreated }: Props) {
  const create = useCreateLookup();
  const fields = useMemo<SettingsField[]>(() => (target ? [
    { name: 'name', label: target.label, type: 'text', required: true, maxLength: 100 },
    ...(target.parent ? [{ name: 'parent_id', label: target.parent.label, type: 'select', required: true, options: target.parent.options,
      placeholder: `Select ${target.parent.label.toLowerCase()}...` } satisfies SettingsField] : []),
  ] : []), [target]);

  const submit = async (values: SettingsValues) => {
    if (!target) return;
    const parentId = target.parent ? String(values.parent_id) : undefined;
    const created = await create.mutateAsync({ type: target.type, name: String(values.name).trim(), parentId });
    toast.success(`${target.label} has been created successfully!`);
    onCreated(String(created.id), parentId);
  };

  return (
    <SettingsFormDialog
      open={!!target} onClose={onClose} resetKey={`${target?.type}-${initialName}`} idPrefix="lookup" size="sm"
      title={`Create ${target?.label ?? ''}`} fields={fields} onSubmit={submit}
      initialValues={{ name: initialName, parent_id: target?.parent?.value ?? '' }}
    />
  );
}
