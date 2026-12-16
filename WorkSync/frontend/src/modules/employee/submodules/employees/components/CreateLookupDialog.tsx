import { useEffect, useRef } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useCreateLookup } from '@/hooks/queries/employee/useEmployees';
import { lookupSchema, type LookupValues } from '../schemas/lookup.schema';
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

/** Horilla "Create Work Type" modal: one required name (+ parent), Save selects the new value in the form. */
export function CreateLookupDialog({ target, initialName = '', onClose, onCreated }: Props) {
  const create = useCreateLookup();
  const hasParent = useRef(Boolean(target?.parent));
  hasParent.current = Boolean(target?.parent);
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<LookupValues>({
    resolver: (values, context, options) => zodResolver(lookupSchema(hasParent.current))(values, context, options),
    defaultValues: { name: '', parent_id: '' },
  }, { key: target ? `lookup:${target.type}` : null });

  useEffect(() => {
    if (target) reset(applyDraft({ name: initialName, parent_id: target.parent?.value ?? '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = handleSubmit(async (values) => {
    if (!target) return;
    try {
      const parentId = target.parent ? values.parent_id : undefined;
      const created = await create.mutateAsync({ type: target.type, name: values.name.trim(), parentId });
      toast.success(`${target.label} has been created successfully!`);
      clearDraft();
      onCreated(String(created.id), parentId);
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : `Could not create the ${target.label.toLowerCase()}`);
    }
  });
  const busy = create.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="sm" title={`Create ${target.label}`} footer={
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        }>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="name" type="text" label={target.label} required maxLength={100} />
            {target.parent && (
              <ControlledField control={control} name="parent_id" type="select" label={target.parent.label} required
                options={target.parent.options} placeholder={`Select ${target.parent.label.toLowerCase()}...`} />
            )}
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
