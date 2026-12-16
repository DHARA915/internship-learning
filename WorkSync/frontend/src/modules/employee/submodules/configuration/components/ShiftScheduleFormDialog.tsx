import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import type { Option } from '@/components/common/form-field/fields/Types';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { WEEK_DAYS } from '../constants/configuration.config';
import { shiftScheduleSchema, type ShiftScheduleValues } from '../schemas/shiftSchedule.schema';
import type { ShiftSchedule } from '../types/configuration.types';

/** Fields kept after "Save And Add Another" so several days can be added to the same shift quickly. */
const KEEP_ON_ADD_ANOTHER = ['shift_id', 'start_time', 'end_time', 'minimum_working_hours', 'is_night_shift', 'auto_checkout', 'auto_checkout_time'] as const;

const EMPTY: ShiftScheduleValues = {
  shift_id: '', minimum_working_hours: '08:15', start_time: '', end_time: '', is_night_shift: false,
  auto_checkout: false, auto_checkout_time: '', day: '', days: [],
};

const fromRow = (row: ShiftSchedule): ShiftScheduleValues => ({
  shift_id: String(row.shift_id), minimum_working_hours: row.minimum_working_hours, start_time: row.start_time, end_time: row.end_time,
  is_night_shift: row.is_night_shift, auto_checkout: row.auto_checkout, auto_checkout_time: row.auto_checkout_time ?? '', day: row.day, days: [],
});

interface Props {
  shiftOptions: Option[];
  target: 'new' | ShiftSchedule | null;
  onClose: () => void;
}

/**
 * Employee → Configuration → Shift Schedule (Horilla "Employee Shift Schedule"): a schedule is created for several
 * days at once (Day is a multiselect), but edited one day at a time (Day is a single select).
 */
export function ShiftScheduleFormDialog({ shiftOptions, target, onClose }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('shift-schedules');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<ShiftScheduleValues>({ resolver: zodResolver(shiftScheduleSchema(!!editing)), defaultValues: EMPTY }, { key: target === 'new' ? 'shift-schedule' : null });
  const autoCheckout = useWatch({ control, name: 'auto_checkout' });

  useEffect(() => {
    if (target) reset(editing ? fromRow(editing) : applyDraft(EMPTY));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body: Record<string, unknown> = {
        shift_id: values.shift_id ? Number(values.shift_id) : null,
        minimum_working_hours: values.minimum_working_hours.trim(), start_time: values.start_time, end_time: values.end_time,
        is_night_shift: values.is_night_shift, auto_checkout: values.auto_checkout,
        auto_checkout_time: values.auto_checkout ? values.auto_checkout_time : '',
      };
      if (editing) body.day = values.day; else body.days = values.days;
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Shift Schedule updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} shift schedules created successfully.` : 'Shift Schedule created successfully.');
      }
      if (!editing) clearDraft();
      if (another && !editing) {
        const next: ShiftScheduleValues = { ...EMPTY };
        for (const key of KEEP_ON_ADD_ANOTHER) (next as Record<string, unknown>)[key] = values[key];
        reset(next);
      } else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the shift schedule');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="lg" title={editing ? 'Update Shift Schedule' : 'Create Employee Shift Schedule'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="shift_id" type="select" id="cfg-schedule-shift" label="Shift" required options={shiftOptions} placeholder="---Choose Shift---" />
            <ControlledField control={control} name="minimum_working_hours" type="text" id="cfg-schedule-min-hours" label="Minimum Working Hours" required maxLength={5} placeholder="HH:MM" />
            <ControlledField control={control} name="start_time" type="time" id="cfg-schedule-start" label="Start Time" required />
            <ControlledField control={control} name="end_time" type="time" id="cfg-schedule-end" label="End Time" required />
            <ControlledField control={control} name="is_night_shift" type="switch" id="cfg-schedule-night" label="Night Shift" />
            <ControlledField control={control} name="auto_checkout" type="switch" id="cfg-schedule-auto" label="Enable Automatic Check Out"
              help="Checks employees out automatically at the time below if they forget." />
            {autoCheckout && (
              <ControlledField control={control} name="auto_checkout_time" type="time" id="cfg-schedule-auto-time" label="Automatic Check Out Time" required className="sm:col-span-2" />
            )}
            {editing ? (
              <ControlledField control={control} name="day" type="select" id="cfg-schedule-day" label="Day" required options={WEEK_DAYS} className="sm:col-span-2" placeholder="---Choose Day---" />
            ) : (
              <ControlledField control={control} name="days" type="multiselect" id="cfg-schedule-days" label="Day" required options={WEEK_DAYS} className="sm:col-span-2" />
            )}
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
