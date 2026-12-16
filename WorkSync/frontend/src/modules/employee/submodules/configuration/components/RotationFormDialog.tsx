import { useEffect } from 'react';
import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import type { Option } from '@/components/common/form-field/fields/Types';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { rotationSchema, type RotationValues } from '../schemas/rotation.schema';
import type { ConfigType, Rotation } from '../types/configuration.types';

const MIN = 2;
const MAX = 10;

interface Props {
  /** 'rotating-shifts' or 'rotating-work-types'. */
  type: ConfigType;
  /** "Shift" / "Work Type". */
  item: string;
  options: Option[];
  target: 'new' | Rotation | null;
  onClose: () => void;
  /** Fires with the saved row's id after a create (the "Create New …" inline flow from another form). */
  onCreated?: (id: number) => void;
  /** Shows "Save And Add Another" when creating (the Configuration page; not the inline create flow). */
  allowAddAnother?: boolean;
}

const idsOf = (target: 'new' | Rotation | null): string[] => (target && target !== 'new' ? target.steps.map((step) => String(step.id)) : []);

/** Horilla rotating shift / rotating work type: a name and "Shift 1", "Shift 2" ... "Add more shift.." (2-10, each picked once). */
export function RotationFormDialog({ type, item, options, target, onClose, onCreated, allowAddAnother = true }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations(type);
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<RotationValues>({ resolver: zodResolver(rotationSchema(item, MIN)), defaultValues: { name: '', steps: idsOf(null) } }, { key: target === 'new' ? 'rotation' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, steps: idsOf(target) } : applyDraft({ name: '', steps: idsOf(null) }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim(), steps: values.steps.filter(Boolean).map(Number) };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success(`${item === 'Shift' ? 'Rotating Shift' : 'Rotating Work Type'} updated successfully.`);
      } else {
        const made = (await create.mutateAsync(body)) as { id?: number; created?: number };
        const noun = item === 'Shift' ? 'rotating shift' : 'rotating work type';
        toast.success(made.created && made.created > 1 ? `${made.created} ${noun}s created successfully.` : `${item === 'Shift' ? 'Rotating Shift' : 'Rotating Work Type'} created successfully.`);
        if (made.id) onCreated?.(made.id);
      }
      if (!editing) clearDraft();
      if (another && !editing && allowAddAnother) reset({ name: '', steps: idsOf(null) }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : `Could not save the rotating ${item.toLowerCase()}`);
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="lg" title={editing ? `Update Rotating ${item}` : `Create Rotating ${item}`} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-rotation-name" label="Name" placeholder="Name" required maxLength={100} autoFocus />
            <Controller control={control} name="steps" render={({ field, fieldState }) => (
              <StepsList idPrefix="cfg-rotation" item={item} options={options} value={field.value} error={fieldState.error?.message}
                onChange={(next) => field.onChange(next)} />
            )} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** "Shift 1", "Shift 2" … and "Add more shift..". Each value can be picked once. */
function StepsList({ idPrefix, item, options, value, error, onChange }: {
  idPrefix: string; item: string; options: Option[]; value: string[]; error?: string; onChange: (values: string[]) => void;
}) {
  const items = value.length >= MIN ? value : [...value, ...Array<string>(MIN - value.length).fill('')];
  const put = (currentIndex: number, currentValue: string) => onChange(items.map((entry, index) => (index === currentIndex ? currentValue : entry)));
  return (
    <div className="grid gap-4 sm:col-span-2">
      {items.map((entry, index) => (
        <div key={index} className="flex items-end gap-2">
          <FormField type="select" name={`steps-${index}`} id={`${idPrefix}-steps-${index}`} label={`${item} ${index + 1}`} required={index < MIN}
            className="min-w-0 flex-1" value={entry} onChange={(currentValue) => put(index, currentValue ?? '')} clearable={index >= MIN}
            options={options.filter((option) => option.value === entry || !items.includes(option.value))} placeholder={`---Choose ${item} ${index + 1}---`} />
          {index >= MIN && (
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item} ${index + 1}`} onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      ))}
      {error && <p role="alert" className="-mt-2 text-xs text-destructive">{error}</p>}
      {items.length < MAX && (
        <Button variant="link" className="justify-self-end text-sm" onClick={() => onChange([...items, ''])}>Add more {item.toLowerCase()}..</Button>
      )}
    </div>
  );
}
