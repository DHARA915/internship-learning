import { useEffect, useState, type FormEvent } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/services/http/apiError';
import { useCreateLookup } from '@/hooks/queries/employee/useEmployees';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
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
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [errors, setErrors] = useState<{ name?: string; parent_id?: string }>({});

  useEffect(() => {
    if (!target) return;
    setName(initialName);
    setParentId(target.parent?.value ?? '');
    setErrors({});
  }, [target, initialName]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    const next = {
      name: name.trim() ? undefined : 'This field is required',
      parent_id: target.parent && !parentId ? 'This field is required' : undefined,
    };
    setErrors(next);
    if (next.name || next.parent_id) return;
    try {
      const created = await create.mutateAsync({ type: target.type, name: name.trim(), parentId: target.parent ? parentId : undefined });
      toast.success(`${target.label} has been created successfully!`);
      onCreated(String(created.id), target.parent ? parentId : undefined);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors);
      else toast.error((err as Error).message);
    }
  };

  const busy = create.isPending;
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && !busy && onClose()}>
      {target && (
        <DialogContent title={`Create ${target.label}`} size="sm">
          <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
            <FormField type="text" id="lookup-name" name="name" label={target.label} placeholder={target.label} autoFocus maxLength={100}
              value={name} onChange={(value) => setName(value)} error={errors.name} required />
            {target.parent && (
              <FormField type="select" id="lookup-parent" name="parent_id" label={target.parent.label} placeholder={`Select ${target.parent.label.toLowerCase()}...`}
                options={target.parent.options} value={parentId} onChange={(value) => setParentId(value)} error={errors.parent_id} required />
            )}
            <div className="flex justify-end">
              <Button type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} {busy ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
