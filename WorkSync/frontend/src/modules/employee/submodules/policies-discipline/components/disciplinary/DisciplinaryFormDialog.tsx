import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Filter } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FieldWrapper, FormField } from '@/components/common/form-field';
import { SettingsFormDialog, type SettingsValues } from '@/components/common/settings-list';
import { ApiError } from '@/services/http/apiError';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { useDisciplinaryMutations, useDisciplinaryOptions } from '@/hooks/queries/employee/useDisciplinaryActions';
import { CONFIG, toBody, toFormValues } from '../../../configuration/constants/configuration.config';
import type { DisciplinaryAction, DisciplinaryEmployee, DisciplinaryInput } from '../../types/disciplinary.types';
import { AvatarStack } from './AvatarStack';
import { AttachmentDrop } from './AttachmentDrop';
import { EmployeePickerDialog } from './EmployeePickerDialog';
import { employeeLabel } from './employeeLabel';

/** What the form is doing: Take An Action, Duplicate (a copy of `row`) or Edit Action. */
export type DisciplinaryFormTarget = { mode: 'create' } | { mode: 'duplicate' | 'edit'; row: DisciplinaryAction } | null;

interface Values { employee_ids: string[]; action_type_id: string; description: string; start_date: string; unit_in: 'days' | 'hours'; days: string; hours: string }
type Errors = Partial<Record<keyof Values | 'attachment', string>>;

const DESCRIPTION_MAX = 255;
const CREATE_ACTION = '__create__';
const today = () => new Date().toLocaleDateString('en-CA');
const empty = (): Values => ({ employee_ids: [], action_type_id: '', description: '', start_date: today(), unit_in: 'days', days: '1', hours: '00:00' });

/** Horilla's Duplicate adds " (copy)" to the description (kept within the limit). */
const copyOf = (text: string) => `${text.slice(0, DESCRIPTION_MAX - 7)} (copy)`;

const fromRow = (disciplinaryAction: DisciplinaryAction, duplicate: boolean): Values => ({
  employee_ids: disciplinaryAction.employees.map((employee) => String(employee.id)), action_type_id: String(disciplinaryAction.action_type_id),
  description: duplicate ? copyOf(disciplinaryAction.description) : disciplinaryAction.description, start_date: disciplinaryAction.start_date,
  unit_in: disciplinaryAction.unit_in ?? 'days', days: disciplinaryAction.days ? String(disciplinaryAction.days) : '1', hours: disciplinaryAction.hours ?? '00:00',
});

function validate(values: Values, suspension: boolean): Errors {
  const errors: Errors = {};
  if (!values.employee_ids.length) errors.employee_ids = 'Choose at least one employee';
  if (!values.action_type_id) errors.action_type_id = 'Action is required';
  if (!values.description.trim()) errors.description = 'Description is required';
  if (!values.start_date) errors.start_date = 'Start date is required';
  if (suspension && values.unit_in === 'days' && !(Number(values.days) >= 1 && Number.isInteger(Number(values.days)))) errors.days = 'Enter at least 1 day';
  if (suspension && values.unit_in === 'hours') {
    if (!/^\d{1,3}:[0-5]\d$/.test(values.hours.trim())) errors.hours = 'Use HH:MM';
    else if (/^0+:00$/.test(values.hours.trim())) errors.hours = 'Enter more than 00:00';
  }
  return errors;
}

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

  const [values, setValues] = useState<Values>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [keepSaved, setKeepSaved] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [picker, setPicker] = useState(false);
  const [newType, setNewType] = useState(false);

  // Fill once per opening; a background refresh never wipes typing.
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(row ? fromRow(row, target!.mode === 'duplicate') : empty());
    setFile(null);
    setKeepSaved(true);
    setErrors({});
  }, [target, row]);

  // Employees already on the action stay listed even when the picker data no longer offers them (e.g. moved team).
  const people = useMemo(() => {
    const map = new Map<number, DisciplinaryEmployee>((options?.employees ?? []).map((pickableEmployee) => [pickableEmployee.id, pickableEmployee]));
    row?.employees.forEach((employee) => { if (!map.has(employee.id)) map.set(employee.id, employee); });
    return [...map.values()];
  }, [options, row]);
  const employeeOptions = people.map((disciplinaryEmployee) => ({ value: String(disciplinaryEmployee.id), label: employeeLabel(disciplinaryEmployee) }));
  const chosen = people.filter((disciplinaryEmployee) => values.employee_ids.includes(String(disciplinaryEmployee.id)));

  const types = useMemo(() => {
    const list = options?.action_types ?? [];
    // The action being edited keeps its type in the list, even one this user may not pick for new actions.
    return row && !list.some((disciplinaryKind) => disciplinaryKind.id === row.action_type_id)
      ? [...list, { id: row.action_type_id, name: row.action_name, action_type: row.action_type, block_login: row.block_login }]
      : list;
  }, [options, row]);
  const type = types.find((currentType) => String(currentType.id) === values.action_type_id);
  const suspension = type?.action_type === 'suspension';
  const canCreateType = can(P.configTab['disciplinary-action-types'].create);
  const typeOptions = [
    ...types.map((currentType) => ({ value: String(currentType.id), label: currentType.name })),
    ...(canCreateType ? [{ value: CREATE_ACTION, label: 'Create Action' }] : []),
  ];

  const set = (patch: Partial<Values>) => {
    setValues((previousValues) => ({ ...previousValues, ...patch }));
    setErrors((previousErrors) => {
      const next = { ...previousErrors };
      for (const key of Object.keys(patch) as (keyof Values)[]) delete next[key];
      return next;
    });
  };

  // The saved file: kept on edit unless removed; on duplicate it is copied unless a new file replaces it.
  const saved = row?.attachment_url && keepSaved ? { name: row.attachment_name ?? 'Attachment', url: row.attachment_url } : null;

  const submit = async (another: boolean) => {
    const found = validate(values, suspension);
    setErrors(found);
    if (Object.keys(found).length) return;
    const input: DisciplinaryInput = {
      employee_ids: values.employee_ids.map(Number), action_type_id: Number(values.action_type_id),
      description: values.description.trim(), start_date: values.start_date,
      unit_in: suspension ? values.unit_in : null,
      days: suspension && values.unit_in === 'days' ? Number(values.days) : null,
      hours: suspension && values.unit_in === 'hours' ? values.hours.trim() : null,
      ...(target?.mode === 'duplicate' && row && keepSaved && !file && { copy_attachment_from: row.id }),
      ...(editing && row?.attachment_url && !keepSaved && !file && { remove_attachment: true }),
    };
    try {
      await save.mutateAsync({ id: editing ? row!.id : undefined, input, file });
      toast.success(editing ? 'Disciplinary action updated successfully.' : 'Disciplinary action created successfully.');
      if (another) { setValues(empty()); setFile(null); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not save the disciplinary action');
    }
  };

  const typeFields = CONFIG['disciplinary-action-types'].fields({ shifts: [], workTypes: [] }, false);
  const createActionType = async (settingsValues: SettingsValues) => {
    const created = await createType.mutateAsync(toBody(typeFields, settingsValues));
    await queryClient.invalidateQueries({ queryKey: queryKeys.disciplinaryActions.options() });
    set({ action_type_id: String(created.id) });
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
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <FieldWrapper id="da-employees" label="Employees" required error={errors.employee_ids}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <FormField type="multiselect" name="employee_ids" id="da-employees" aria-label="Employees" placeholder="Search employees" showError={false}
                      options={employeeOptions} value={values.employee_ids} onChange={(currentValues) => set({ employee_ids: currentValues })} error={errors.employee_ids} />
                  </div>
                  <Button type="button" variant="outlinePrimary" size="sm" className="h-9 shrink-0" onClick={() => setPicker(true)}>
                    <Filter className="size-3.5" /> Filter
                  </Button>
                </div>
                {chosen.length > 0 && <div className="mt-2"><AvatarStack people={chosen} max={5} /></div>}
              </FieldWrapper>

              <FormField type="select" name="action_type_id" id="da-action" label="Action" required placeholder="---Choose Action---"
                options={typeOptions} value={values.action_type_id} error={errors.action_type_id}
                onChange={(value) => (value === CREATE_ACTION ? setNewType(true) : set({ action_type_id: value }))} />

              <FormField type="textarea" name="description" id="da-description" label="Description" required rows={3} maxLength={DESCRIPTION_MAX}
                placeholder="Description" value={values.description} onChange={(value) => set({ description: value })} error={errors.description} />

              {suspension && (
                <FormField type="select" name="unit_in" id="da-unit" label="Unit in" required clearable={false}
                  options={[{ value: 'days', label: 'Days' }, { value: 'hours', label: 'Hours' }]}
                  value={values.unit_in} onChange={(value) => set({ unit_in: (value || 'days') as Values['unit_in'] })} />
              )}
              {suspension && values.unit_in === 'days' && (
                <FormField type="number" name="days" id="da-days" label="Days" required min={1} step={1} value={values.days}
                  onChange={(value) => set({ days: value })} error={errors.days} />
              )}
              {suspension && values.unit_in === 'hours' && (
                <FormField type="text" name="hours" id="da-hours" label="Hours" required maxLength={6} placeholder="00:00" value={values.hours}
                  onChange={(value) => set({ hours: value })} error={errors.hours} />
              )}

              <FormField type="date" name="start_date" id="da-start" label="Start date" required value={values.start_date}
                onChange={(value) => set({ start_date: value })} error={errors.start_date} />

              <FieldWrapper id="da-attachment" label="Attachment" error={errors.attachment}>
                <AttachmentDrop id="da-attachment" file={file} onChange={setFile} saved={saved} onRemoveSaved={() => setKeepSaved(false)} invalid={!!errors.attachment} />
              </FieldWrapper>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <EmployeePickerDialog open={picker} onOpenChange={setPicker} employees={options?.employees ?? []}
        value={values.employee_ids.map(Number)} onAdd={(ids) => set({ employee_ids: ids.map(String) })} />

      <SettingsFormDialog open={newType} onClose={() => setNewType(false)} resetKey="da-new-type" idPrefix="da-type" title="Create Disciplinary Action Type"
        fields={typeFields} initialValues={toFormValues(typeFields)} onSubmit={createActionType} />
    </>
  );
}
