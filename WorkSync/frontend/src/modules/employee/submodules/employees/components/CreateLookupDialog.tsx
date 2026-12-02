import { useEffect, useState, type FormEvent } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/services/http/apiError';
import { useCreateLookup } from '@/hooks/queries/employee/useEmployees';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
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
            <div>
              <label htmlFor="lookup-name" className="mb-1.5 block text-xs font-medium">{target.label}<span className="ml-0.5 text-primary">*</span></label>
              <Input id="lookup-name" autoFocus value={name} maxLength={100} state={errors.name ? 'invalid' : 'default'}
                placeholder={target.label} onChange={(e) => setName(e.target.value)} />
              {errors.name && <p role="alert" className="mt-1 text-xs text-destructive">{errors.name}</p>}
            </div>
            {target.parent && (
              <div>
                <label htmlFor="lookup-parent" className="mb-1.5 block text-xs font-medium">{target.parent.label}<span className="ml-0.5 text-primary">*</span></label>
                <Combobox id="lookup-parent" look="form" aria-label={target.parent.label} value={parentId} onChange={setParentId}
                  state={errors.parent_id ? 'invalid' : 'default'} options={target.parent.options} placeholder={`Select ${target.parent.label.toLowerCase()}...`} />
                {errors.parent_id && <p role="alert" className="mt-1 text-xs text-destructive">{errors.parent_id}</p>}
              </div>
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
