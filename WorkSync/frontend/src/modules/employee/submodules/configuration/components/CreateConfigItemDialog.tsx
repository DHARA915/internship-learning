import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { ShiftFormDialog } from './ShiftFormDialog';
import { WorkTypeFormDialog } from './WorkTypeFormDialog';
import { RotationFormDialog } from './RotationFormDialog';
import type { ConfigType } from '../types/configuration.types';

interface Props {
  /** Which Configuration list: 'shifts', 'work-types', 'rotating-shifts', 'rotating-work-types' … */
  type: ConfigType;
  open: boolean;
  onClose: () => void;
  /** The new row's id, so the form that opened this can pick it. */
  onCreated?: (id: number | undefined) => void;
}

/**
 * The Configuration "Create ..." window (same fields and rules as Employee → Configuration), opened from another form's
 * "Create ..." option at the end of a list (a shift, a work type, a rotation). The lists refresh when it saves.
 */
export function CreateConfigItemDialog({ type, open, onClose, onCreated }: Props) {
  const { data: lookups } = useEmployeeLookups();
  const shiftOptions = (lookups?.shifts ?? []).map((value) => ({ value: String(value.id), label: value.name }));
  const workTypeOptions = (lookups?.workTypes ?? []).map((item) => ({ value: String(item.id), label: item.name }));

  if (type === 'shifts') {
    return <ShiftFormDialog target={open ? 'new' : null} onClose={onClose} allowAddAnother={false} onCreated={onCreated} />;
  }
  if (type === 'work-types') {
    return <WorkTypeFormDialog target={open ? 'new' : null} onClose={onClose} allowAddAnother={false} onCreated={onCreated} />;
  }
  if (type === 'rotating-shifts' || type === 'rotating-work-types') {
    const item = type === 'rotating-shifts' ? 'Shift' : 'Work Type';
    const options = type === 'rotating-shifts' ? shiftOptions : workTypeOptions;
    return <RotationFormDialog type={type} item={item} options={options} target={open ? 'new' : null} onClose={onClose} allowAddAnother={false} onCreated={onCreated} />;
  }
  return null;
}
