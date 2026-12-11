import { useEffect, useRef } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useShiftRosterMutations } from '@/hooks/queries/employee/useShiftRoster';
import { personLabel } from '../../requests/components/personLabel';
import { formatDate } from '@/utils/date';
import { DAY_OFF, rosterEditSchema, type RosterEditValues } from '../schemas/workSchedule.schema';
import type { RosterCell, RosterEmployee } from '../types/shiftRoster.types';

export interface RosterEditTarget { employee: RosterEmployee; cell: RosterCell }
const OFF = DAY_OFF;

/**
 * Change one employee's shift for a day or a range (a day off too), or remove the change. Only today and later days can
 * be changed; the server says under the date when a day has passed or a shift is gone.
 */
export function RosterEditDialog({ target, shifts, onClose }: { target: RosterEditTarget | null; shifts: { id: number; name: string }[]; onClose: () => void }) {
  const { edit } = useShiftRosterMutations();
  // Removing a change needs no shift, so the resolver reads which button was pressed.
  const clearing = useRef(false);
  const resolver: Resolver<RosterEditValues> = (values, context, options) => zodResolver(rosterEditSchema(clearing.current))(values, context, options);
  const { control, handleSubmit, reset, setError, formState: { isSubmitting: busy } } = useForm<RosterEditValues>({ resolver, defaultValues: { date_from: '', date_to: '', shift: '' } });
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    const key = target ? `${target.employee.id}-${target.cell.date}` : null;
    if (!key) filledFor.current = null;
    if (!target || !key || filledFor.current === key) return;
    filledFor.current = key;
    reset({ date_from: target.cell.date, date_to: target.cell.date, shift: target.cell.off ? OFF : String(target.cell.shift_id ?? '') });
  }, [target, reset]);

  const save = (clear: boolean) => {
    clearing.current = clear;
    return handleSubmit(async (values) => {
      if (!target) return;
      try {
        await edit.mutateAsync({
          employee_id: target.employee.id, date_from: values.date_from, date_to: values.date_to || null,
          shift_id: values.shift === OFF || !values.shift ? null : Number(values.shift), clear,
        });
        toast.success(clear ? 'Roster change removed.' : 'Shift roster updated successfully.');
        onClose();
      } catch (error) {
        setServerErrors(error, setError);
        toast.error(error instanceof Error ? error.message : 'Could not update the roster');
      }
    })();
  };

  const footer = (
    <>
      {target?.cell.source === 'roster' && <Button variant="soft" disabled={busy} onClick={() => void save(true)}>Remove change</Button>}
      <Button disabled={busy} onClick={() => void save(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="md" title="Edit Shift Roster" footer={footer}>
          <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void save(false); }}>
            <p className="text-sm text-text-soft sm:col-span-2">
              {personLabel(target.employee)}: {target.cell.off ? 'day off' : (target.cell.shift_name ?? 'no shift')} on {formatDate(target.cell.date)}. The change only affects the days you choose.
            </p>
            <ControlledField control={control} name="date_from" type="date" id="re-from" label="From Date" required />
            <ControlledField control={control} name="date_to" type="date" id="re-to" label="To Date" />
            <ControlledField control={control} name="shift" type="select" id="re-shift" label="Shift" required placeholder="Select option" clearable={false} className="sm:col-span-2"
              options={[...shifts.map((shift) => ({ value: String(shift.id), label: shift.name })), { value: OFF, label: 'Day off' }]} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
