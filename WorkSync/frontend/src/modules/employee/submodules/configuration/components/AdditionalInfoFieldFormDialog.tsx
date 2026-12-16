import { useEffect, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { cn } from '@/lib/cn';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { FIELD_TYPES } from '../constants/configuration.config';
import { additionalInfoFieldSchema, type AdditionalInfoFieldValues } from '../schemas/additionalInfoField.schema';
import type { AdditionalInfoField } from '../types/configuration.types';

const STEPS = [{ title: 'Field', hint: 'Label, type and options.' }, { title: 'Order', hint: 'Where it sits among the others.' }];

const EMPTY: AdditionalInfoFieldValues = { name: '', field_type: 'text', help_text: '', options: '', is_required: false, is_active: true, sort_order: '0' };
const fromRow = (row: AdditionalInfoField): AdditionalInfoFieldValues => ({
  name: row.name, field_type: row.field_type, help_text: row.help_text ?? '', options: row.options.join('\n'),
  is_required: row.is_required, is_active: row.is_active, sort_order: String(row.sort_order),
});

interface Props { target: 'new' | AdditionalInfoField | null; onClose: () => void }

/** Employee → Configuration → Additional Info Fields (Horilla, a 2-step wizard: Field, then Order). */
export function AdditionalInfoFieldFormDialog({ target, onClose }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('additional-info-fields');
  const { control, handleSubmit, reset, setError, trigger, applyDraft, clearDraft } = useDraftForm<AdditionalInfoFieldValues>({ resolver: zodResolver(additionalInfoFieldSchema), defaultValues: EMPTY }, { key: target === 'new' ? 'additional-info-field' : null });
  const fieldType = useWatch({ control, name: 'field_type' });
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (target) { reset(editing ? fromRow(editing) : applyDraft(EMPTY)); setStep(0); }
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = async () => {
    if (await trigger(['name', 'field_type', 'help_text', 'options'])) setStep(1);
  };

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = {
        name: values.name.trim(), field_type: values.field_type,
        help_text: values.help_text.trim() || null,
        options: values.field_type === 'select' ? values.options.split('\n').map((line) => line.trim()).filter(Boolean) : [],
        is_required: values.is_required, is_active: values.is_active,
        sort_order: values.sort_order.trim() === '' ? null : Number(values.sort_order),
      };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Additional Info Field updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} additional info fields created successfully.` : 'Additional Info Field created successfully.');
      }
      if (!editing) clearDraft();
      if (another && !editing) { reset(EMPTY); setStep(0); } else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the additional info field');
    }
  }, () => setStep(0))();

  const last = step === STEPS.length - 1;
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="lg" title={editing ? 'Update Additional Info Field' : 'Create Additional Info Field'} footer={<>
          {step > 0 && <Button variant="secondary" disabled={busy} onClick={() => setStep(0)}><ChevronLeft className="size-4" /> Back</Button>}
          {!last ? (
            <Button onClick={() => void next()}>Next <ChevronRight className="size-4" /></Button>
          ) : (
            <>
              {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
              <Button disabled={busy} onClick={() => void submit(false)}>{busy && <LoaderCircle className="size-3.5 animate-spin" />} Save</Button>
            </>
          )}
        </>}>
          <ol className="mb-5 grid gap-2 sm:grid-cols-2" aria-label="Steps">
            {STEPS.map((currentStep, index) => (
              <li key={currentStep.title} aria-current={index === step ? 'step' : undefined}
                className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5', index === step ? 'border-primary' : 'border-border')}>
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  index === step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{index + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{currentStep.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{currentStep.hint}</span>
                </span>
              </li>
            ))}
          </ol>
          <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (last) void submit(false); else void next(); }}>
            {step === 0 && (
              <>
                <ControlledField control={control} name="name" type="text" id="cfg-field-label" label="Label" placeholder="Label" required maxLength={100} className="sm:col-span-2" autoFocus />
                <ControlledField control={control} name="field_type" type="select" id="cfg-field-type" label="Type" required options={FIELD_TYPES} />
                <ControlledField control={control} name="help_text" type="text" id="cfg-field-help" label="Help Text" maxLength={200} className="sm:col-span-2"
                  placeholder="Shown under the input to guide whoever fills it" />
                {fieldType === 'select' && (
                  <ControlledField control={control} name="options" type="textarea" id="cfg-field-options" label="Options" rows={4} className="sm:col-span-2"
                    placeholder="One option per line" help="The choices in the dropdown, one per line (at least 2)." />
                )}
                <ControlledField control={control} name="is_required" type="switch" id="cfg-field-required" label="Required" />
                <ControlledField control={control} name="is_active" type="switch" id="cfg-field-active" label="Active" />
              </>
            )}
            {step === 1 && (
              <ControlledField control={control} name="sort_order" type="number" id="cfg-field-order" label="Order" className="sm:col-span-2" placeholder="0"
                help="Lower numbers come first on the Additional Info tab (0–999)." />
            )}
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
