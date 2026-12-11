import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { SettingsFormDialog, type SettingsValues } from '@/components/common/settings-list';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { useDisciplinaryMutations, useDisciplinaryOptions } from '@/hooks/queries/employee/useDisciplinaryActions';
import { CONFIG, toBody, toFormValues } from '../../../configuration/constants/configuration.config';
import { DESCRIPTION_MAX, disciplinarySchema, type DisciplinaryValues } from '../../schemas/disciplinary.schema';
import type { DisciplinaryAction, DisciplinaryEmployee, DisciplinaryInput } from '../../types/disciplinary.types';
import { AttachmentDrop } from './AttachmentDrop';
import { EmployeesField } from '@/components/common/EmployeesField';

/** What the form is doing: Take An Action, Duplicate (a copy of `row`) or Edit Action. */
export type DisciplinaryFormTarget = { mode: 'create' } | { mode: 'duplicate' | 'edit'; row: DisciplinaryAction } | null;

const today = () => new Date().toLocaleDateString('en-CA');
const empty = (): DisciplinaryValues => ({ employee_ids: [], action_type_id: '', description: '', start_date: today(), unit_in: 'days', days: '1', hours: '00:00', attachment: null, keep_saved_attachment: true });

/** Horilla's Duplicate adds " (copy)" to the description (kept within the limit). */
const copyOf = (text: string) => `${text.slice(0, DESCRIPTION_MAX - 7)} (copy)`;

const fromRow = (disciplinaryAction: DisciplinaryAction, duplicate: boolean): DisciplinaryValues => ({
  employee_ids: disciplinaryAction.employees.map((employee) => String(employee.id)), action_type_id: String(disciplinaryAction.action_type_id),
  description: duplicate ? copyOf(disciplinaryAction.description) : disciplinaryAction.description, start_date: disciplinaryAction.start_date,
  unit_in: disciplinaryAction.unit_in ?? 'days', days: disciplinaryAction.days ? String(disciplinaryAction.days) : '1', hours: disciplinaryAction.hours ?? '00:00',
  attachment: null, keep_saved_attachment: true,
});

interface Props { target: DisciplinaryFormTarget; onClose: () => void }

/**
 * Horilla "Take An Action" / "Duplicate" / "Edit Action": Employees (with the Filter picker), Action (with Create Action),
 * Description, Unit in + Days or Hours for a suspension, Start date and one Attachment.
 */
export function DisciplinaryFormDialog({ target, onClose }: Props) {
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const { data: options } = useDisciplinaryOptions(!!target);
  const { save } = useDisciplinaryMutations();
  const createType = useConfigurationMutations('disciplinary-action-types').create;
  const row = target && target.mode !== 'create' ? target.row : null;
  const editing = target?.mode === 'edit';

  const [newType, setNewType] = useState(false);
  // Whether the chosen action is a suspension decides if its length is asked, so the resolver reads it when the form is validated.
  const suspensionRule = useRef(false);
  const resolver: Resolver<DisciplinaryValues> = (formValues, context, resolverOptions) => zodResolver(disciplinarySchema(suspensionRule.current))(formValues, context, resolverOptions);
  const { control, handleSubmit, reset, setError, setValue } = useForm<DisciplinaryValues>({ resolver, defaultValues: empty() });
  const values = useWatch({ control }) as DisciplinaryValues;

  // Fill once per opening; a background refresh never wipes typing.
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    reset(row ? fromRow(row, target?.mode === 'duplicate') : empty());
  }, [target, row, reset]);

  // Employees already on the action stay listed even when the picker data no longer offers them (e.g. moved team).
  const people = useMemo(() => {
    const map = new Map<number, DisciplinaryEmployee>((options?.employees ?? []).map((pickableEmployee) => [pickableEmployee.id, pickableEmployee]));
    row?.employees.forEach((employee) => { if (!map.has(employee.id)) map.set(employee.id, employee); });
    return [...map.values()];
  }, [options, row]);

  const types = useMemo(() => {
    const list = options?.action_types ?? [];
    // The action being edited keeps its type in the list, even one this user may not pick for new actions.
    return row && !list.some((disciplinaryKind) => disciplinaryKind.id === row.action_type_id)
      ? [...list, { id: row.action_type_id, name: row.action_name, action_type: row.action_type, block_login: row.block_login }]
      : list;
  }, [options, row]);
  const type = types.find((currentType) => String(currentType.id) === values.action_type_id);
  const suspension = type?.action_type === 'suspension';
  useEffect(() => { suspensionRule.current = suspension; }, [suspension]);
  const canCreateType = can(P.configTab['disciplinary-action-types'].create);
  const typeOptions = [
    ...types.map((currentType) => ({ value: String(currentType.id), label: currentType.name })),
  ];

  // The saved file: kept on edit unless removed; on duplicate it is copied unless a new file replaces it.
  const keepSaved = values.keep_saved_attachment;
  const saved = row?.attachment_url && keepSaved ? { name: row.attachment_name ?? 'Attachment', url: row.attachment_url } : null;

  const submit = (another: boolean) => handleSubmit(async (formValues) => {
    const attachment = formValues.attachment;
    const input: DisciplinaryInput = {
      employee_ids: formValues.employee_ids.map(Number), action_type_id: Number(formValues.action_type_id),
      description: formValues.description.trim(), start_date: formValues.start_date,
      unit_in: suspension ? formValues.unit_in : null,
      days: suspension && formValues.unit_in === 'days' ? Number(formValues.days) : null,
      hours: suspension && formValues.unit_in === 'hours' ? formValues.hours.trim() : null,
      ...(target?.mode === 'duplicate' && row && formValues.keep_saved_attachment && !attachment && { copy_attachment_from: row.id }),
      ...(editing && row?.attachment_url && !formValues.keep_saved_attachment && !attachment && { remove_attachment: true }),
    };
    try {
      await save.mutateAsync({ id: editing ? row?.id : undefined, input, file: attachment });
      toast.success(editing ? 'Disciplinary action updated successfully.' : 'Disciplinary action created successfully.');
      if (another) reset(empty()); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the disciplinary action');
    }
  })();

  const typeFields = CONFIG['disciplinary-action-types'].fields({ shifts: [], workTypes: [] }, false);
  const createActionType = async (settingsValues: SettingsValues) => {
    const created = await createType.mutateAsync(toBody(typeFields, settingsValues));
    await queryClient.invalidateQueries({ queryKey: queryKeys.disciplinaryActions.options() });
    setValue('action_type_id', String(created.id), { shouldValidate: true });
    toast.success('Action type created successfully.');
  };

  const busy = save.isPending;
  const title = editing ? 'Edit Action' : target?.mode === 'duplicate' ? 'Duplicate' : 'Take An Action';
  const footer = (
    <>
      {target?.mode === 'create' && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );
  return (
    <>
      <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
        {target && (
          <DialogContent size="lg" className="sm:w-[700px]" title={title} footer={footer}>
            <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
              <Controller control={control} name="employee_ids" render={({ field, fieldState }) => (
                <EmployeesField id="da-employees" required employees={people} value={field.value} error={fieldState.error?.message} onChange={field.onChange} />
              )} />

              <ControlledField control={control} name="action_type_id" type="select" id="da-action" label="Action" required placeholder="---Choose Action---"
                options={typeOptions} onCreate={canCreateType ? () => setNewType(true) : undefined} createLabel="Create New Action" />

              <ControlledField control={control} name="description" type="textarea" id="da-description" label="Description" required rows={3} maxLength={DESCRIPTION_MAX} placeholder="Description" />

              {suspension && (
                <ControlledField control={control} name="unit_in" type="select" id="da-unit" label="Unit in" required clearable={false}
                  options={[{ value: 'days', label: 'Days' }, { value: 'hours', label: 'Hours' }]} />
              )}
              {suspension && values.unit_in === 'days' && <ControlledField control={control} name="days" type="number" id="da-days" label="Days" required min={1} step={1} />}
              {suspension && values.unit_in === 'hours' && <ControlledField control={control} name="hours" type="text" id="da-hours" label="Hours" required maxLength={6} placeholder="00:00" />}

              <ControlledField control={control} name="start_date" type="date" id="da-start" label="Start date" required />

              <Controller control={control} name="attachment" render={({ field, fieldState }) => (
                <FieldWrapper id="da-attachment" label="Attachment" error={fieldState.error?.message}>
                  <AttachmentDrop id="da-attachment" file={field.value} onChange={field.onChange} saved={saved} onRemoveSaved={() => setValue('keep_saved_attachment', false)} invalid={!!fieldState.error} />
                </FieldWrapper>
              )} />
              <Button variant="bare" type="submit" className="hidden" />
            </form>
          </DialogContent>
        )}
      </Dialog>


      <SettingsFormDialog open={newType} onClose={() => setNewType(false)} resetKey="da-new-type" idPrefix="da-type" title="Create Disciplinary Action Type"
        fields={typeFields} initialValues={toFormValues(typeFields)} onSubmit={createActionType} />
    </>
  );
}
