import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useShiftRosterMutations } from '@/hooks/queries/employee/useShiftRoster';
import { personLabel } from '../../requests/components/personLabel';
import { formatDate } from '@/utils/date';
import type { RosterCell, RosterEmployee } from '../types/shiftRoster.types';

export interface RosterEditTarget { employee: RosterEmployee; cell: RosterCell }
interface Values { date_from: string; date_to: string; shift: string }
type Errors = Partial<Record<keyof Values | 'employee', string>>;
const OFF = 'off';

/**
 * Change one employee's shift for a day or a range (a day off too), or remove the change. Only today and later days can
 * be changed; the server says under the date when a day has passed or a shift is gone.
 */
export function RosterEditDialog({ target, shifts, onClose }: { target: RosterEditTarget | null; shifts: { id: number; name: string }[]; onClose: () => void }) {
  const { edit } = useShiftRosterMutations();
  const [values, setValues] = useState<Values>({ date_from: '', date_to: '', shift: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    const key = target ? `${target.employee.id}-${target.cell.date}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues({ date_from: target!.cell.date, date_to: target!.cell.date, shift: target!.cell.off ? OFF : String(target!.cell.shift_id ?? '') });
    setErrors({});
  }, [target]);

  const set = (patch: Partial<Values>) => {
    setValues((previousValues) => ({ ...previousValues, ...patch }));
    setErrors((previousErrors) => { const next = { ...previousErrors }; for (const key of Object.keys(patch) as (keyof Values)[]) delete next[key]; return next; });
  };

  const save = async (clear: boolean) => {
    const found: Errors = {};
    if (!values.date_from) found.date_from = 'From date is required';
    if (values.date_to && values.date_to < values.date_from) found.date_to = 'To date must be on or after the from date';
    if (!clear && !values.shift) found.shift = 'Choose a shift or Day off';
    setErrors(found);
    if (Object.keys(found).length || !target) return;
    setBusy(true);
    try {
      await edit.mutateAsync({
        employee_id: target.employee.id, date_from: values.date_from, date_to: values.date_to || null,
        shift_id: values.shift === OFF || !values.shift ? null : Number(values.shift), clear,
      });
      toast.success(clear ? 'Roster change removed.' : 'Shift roster updated successfully.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not update the roster');
    } finally {
      setBusy(false);
    }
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
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <p className="text-sm text-text-soft sm:col-span-2">
              {personLabel(target.employee)}: {target.cell.off ? 'day off' : (target.cell.shift_name ?? 'no shift')} on {formatDate(target.cell.date)}. The change only affects the days you choose.
            </p>
            <FormField type="date" name="date_from" id="re-from" label="From Date" required value={values.date_from} error={errors.date_from} onChange={(value) => set({ date_from: value })} />
            <FormField type="date" name="date_to" id="re-to" label="To Date" value={values.date_to} error={errors.date_to} onChange={(value) => set({ date_to: value })} />
            <FormField type="select" name="shift" id="re-shift" label="Shift" required placeholder="Select option" clearable={false} className="sm:col-span-2"
              options={[...shifts.map((shift) => ({ value: String(shift.id), label: shift.name })), { value: OFF, label: 'Day off' }]} value={values.shift} error={errors.shift ?? errors.employee}
              onChange={(value) => set({ shift: value })} />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
