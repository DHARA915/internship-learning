import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { ListGroup } from '@/components/common/GroupedList';
import { emptyValue, type ConfigField, type ConfigValues } from '@/components/common/config-list';
import type { Option } from '@/components/common/form-field/fields/Types';
import type {
  AdditionalInfoField, AnyConfigRow, ConfigType, DisciplinaryActionType, EmployeeTag, NamedRef, Rotation, Shift, ShiftSchedule,
} from '../types/configuration.types';

/** Dropdown lists the forms use (from the employee lookups). */
export interface ConfigOptions { shifts: Option[]; workTypes: Option[] }

export interface TabConfig {
  /** Tab label (Horilla). */
  tab: string;
  title: string;
  /** Singular, for "Create Shift" / "Update Shift". */
  noun: string;
  description: string;
  fields: (o: ConfigOptions) => ConfigField[];
  /** Header of the first column (its cell is the row name, or `primaryText`). */
  primaryHeader: string;
  primaryText?: (row: AnyConfigRow) => string;
  columns?: DataTableColumn<AnyConfigRow>[];
  groupBy?: (row: AnyConfigRow) => ListGroup;
  /** Fields kept after "Save and add another" (e.g. the shift, to add several days in a row). */
  keepOnAddAnother?: string[];
}

export const WEEK_DAYS: Option[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  .map((d) => ({ value: d, label: d[0]!.toUpperCase() + d.slice(1) }));
const ACTION_TYPES: Option[] = [{ value: 'warning', label: 'Warning' }, { value: 'suspension', label: 'Suspension' }, { value: 'dismissal', label: 'Dismissal' }];
const FIELD_TYPES: Option[] = [{ value: 'text', label: 'Text' }, { value: 'number', label: 'Number' }, { value: 'date', label: 'Date' }, { value: 'select', label: 'Dropdown' }];
const labelOf = (list: Option[], v: string) => list.find((o) => o.value === v)?.label ?? v;

const yesNo = (v: boolean) => (v ? <Badge tone="success">Yes</Badge> : <span className="text-muted-foreground">No</span>);
const name = (label: string): ConfigField => ({ name: 'name', label, type: 'text', required: true, maxLength: 100, wide: true });
/** "Morning Shift → Evening Shift" */
const stepsCell = (steps: NamedRef[]) => (
  <span className="flex flex-wrap items-center gap-1">
    {steps.map((s, i) => (
      <span key={s.id} className="inline-flex items-center gap-1">
        {i > 0 && <ArrowRight className="size-3 text-muted-foreground" aria-hidden />}
        <Badge>{s.name}</Badge>
      </span>
    ))}
  </span>
);
const stepsColumn = (header: string): DataTableColumn<AnyConfigRow> => ({
  key: 'steps', header, width: 320, text: (r) => (r as Rotation).steps.map((s) => s.name).join(' → '), cell: (r) => stepsCell((r as Rotation).steps),
});

export const CONFIG_TABS: ConfigType[] = [
  'shifts', 'shift-schedules', 'rotating-shifts', 'work-types', 'rotating-work-types',
  'employee-types', 'employee-tags', 'additional-info-fields', 'disciplinary-action-types',
];

export const CONFIG: Record<ConfigType, TabConfig> = {
  shifts: {
    tab: 'Shift', title: 'Shifts', noun: 'Shift', primaryHeader: 'Shift',
    description: 'Working shifts employees are assigned to, with the minutes they may arrive late without being marked late.',
    fields: () => [
      name('Shift'),
      { name: 'grace_minutes', label: 'Grace time (minutes)', type: 'number', placeholder: 'e.g. 15', help: 'Minutes after the start before a check-in counts as late (0–120). Leave empty for none.', wide: true },
    ],
    columns: [{ key: 'grace_minutes', header: 'Grace Time', width: 140, text: (r) => ((r as Shift).grace_minutes === null ? null : `${(r as Shift).grace_minutes} min`) }],
  },
  'shift-schedules': {
    tab: 'Shift Schedule', title: 'Shift Schedules', noun: 'Shift Schedule', primaryHeader: 'Shift',
    primaryText: (r) => (r as ShiftSchedule).shift_name,
    description: 'Working hours of each shift per day. A night shift ends the next day.',
    keepOnAddAnother: ['shift_id', 'start_time', 'end_time', 'minimum_working_hours', 'is_night_shift', 'auto_checkout', 'auto_checkout_time'],
    fields: (o) => [
      { name: 'shift_id', label: 'Shift', type: 'select', required: true, options: o.shifts },
      { name: 'day', label: 'Day', type: 'select', required: true, options: WEEK_DAYS },
      { name: 'start_time', label: 'Start time', type: 'time', required: true },
      { name: 'end_time', label: 'End time', type: 'time', required: true },
      { name: 'minimum_working_hours', label: 'Minimum working hours', type: 'text', required: true, maxLength: 5, placeholder: 'HH:MM, e.g. 08:00', help: 'Hours and minutes worked for a full day.' },
      { name: 'is_night_shift', label: 'Night shift', type: 'checkbox', help: 'Ends the next day (e.g. 22:00 – 06:00).' },
      { name: 'auto_checkout', label: 'Auto check-out', type: 'checkbox', help: 'Check employees out automatically if they forget.' },
      { name: 'auto_checkout_time', label: 'Auto check-out time', type: 'time', required: true, showIf: (v) => Boolean(v.auto_checkout) },
    ],
    columns: [
      { key: 'day', header: 'Day', width: 120, text: (r) => labelOf(WEEK_DAYS, (r as ShiftSchedule).day) },
      { key: 'start_time', header: 'Start Time', width: 110, text: (r) => (r as ShiftSchedule).start_time },
      { key: 'end_time', header: 'End Time', width: 110, text: (r) => (r as ShiftSchedule).end_time },
      { key: 'minimum_working_hours', header: 'Minimum Hours', width: 140, text: (r) => (r as ShiftSchedule).minimum_working_hours },
      { key: 'is_night_shift', header: 'Night Shift', width: 110, text: (r) => ((r as ShiftSchedule).is_night_shift ? 'Yes' : 'No'), cell: (r) => yesNo((r as ShiftSchedule).is_night_shift) },
      { key: 'auto_checkout', header: 'Auto Check-out', width: 140, text: (r) => (r as ShiftSchedule).auto_checkout_time ?? 'No',
        cell: (r) => ((r as ShiftSchedule).auto_checkout ? <Badge tone="success">{(r as ShiftSchedule).auto_checkout_time}</Badge> : yesNo(false)) },
    ],
  },
  'rotating-shifts': {
    tab: 'Rotating Shift', title: 'Rotating Shifts', noun: 'Rotating Shift', primaryHeader: 'Rotating Shift',
    description: 'Shifts that take turns, in this order (e.g. a week of mornings, then a week of evenings).',
    fields: (o) => [
      name('Rotating shift'),
      { name: 'steps', label: 'Shifts', type: 'multiselect', required: true, options: o.shifts, wide: true, help: 'Pick at least 2, in the order they rotate.' },
    ],
    columns: [stepsColumn('Shifts (in order)')],
  },
  'work-types': {
    tab: 'Work Type', title: 'Work Types', noun: 'Work Type', primaryHeader: 'Work Type',
    description: 'Where employees work: from the office, from home, hybrid and so on.',
    fields: () => [name('Work type')],
  },
  'rotating-work-types': {
    tab: 'Rotating Work Type', title: 'Rotating Work Types', noun: 'Rotating Work Type', primaryHeader: 'Rotating Work Type',
    description: 'Work types that take turns, in this order (e.g. office one week, home the next).',
    fields: (o) => [
      name('Rotating work type'),
      { name: 'steps', label: 'Work types', type: 'multiselect', required: true, options: o.workTypes, wide: true, help: 'Pick at least 2, in the order they rotate.' },
    ],
    columns: [stepsColumn('Work Types (in order)')],
  },
  'employee-types': {
    tab: 'Employee Type', title: 'Employee Types', noun: 'Employee Type', primaryHeader: 'Employee Type',
    description: 'Kinds of employment: full-time, part-time, contract, intern and so on.',
    fields: () => [name('Employee type')],
  },
  'employee-tags': {
    tab: 'Employee Tags', title: 'Employee Tags', noun: 'Tag', primaryHeader: 'Tag',
    description: 'Labels to mark employees (e.g. Mentor, Key Resource), each with its own colour.',
    fields: () => [name('Tag'), { name: 'color', label: 'Colour', type: 'color', required: true, wide: true }],
    columns: [{
      key: 'color', header: 'Colour', width: 160, text: (r) => (r as EmployeeTag).color,
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          <span className="size-4 rounded-full border border-border" style={{ backgroundColor: (r as EmployeeTag).color }} aria-hidden />
          <span className="font-mono text-xs">{(r as EmployeeTag).color}</span>
        </span>
      ),
    }],
  },
  'additional-info-fields': {
    tab: 'Additional Info', title: 'Additional Info Fields', noun: 'Field', primaryHeader: 'Field',
    description: 'Extra details to keep about employees (e.g. Blood Group, T-Shirt Size), with their type.',
    fields: () => [
      name('Field name'),
      { name: 'field_type', label: 'Type', type: 'select', required: true, options: FIELD_TYPES },
      { name: 'is_required', label: 'Required', type: 'checkbox', help: 'Must be filled in for every employee.' },
      { name: 'options', label: 'Options', type: 'lines', wide: true, placeholder: 'One option per line', help: 'The choices in the dropdown, one per line (at least 2).',
        showIf: (v) => v.field_type === 'select' },
    ],
    columns: [
      { key: 'field_type', header: 'Type', width: 120, text: (r) => labelOf(FIELD_TYPES, (r as AdditionalInfoField).field_type) },
      { key: 'options', header: 'Options', width: 260, text: (r) => (r as AdditionalInfoField).options.join(', ') || null },
      { key: 'is_required', header: 'Required', width: 110, text: (r) => ((r as AdditionalInfoField).is_required ? 'Yes' : 'No'), cell: (r) => yesNo((r as AdditionalInfoField).is_required) },
    ],
  },
  'disciplinary-action-types': {
    tab: 'Disciplinary Action Type', title: 'Disciplinary Action Types', noun: 'Disciplinary Action Type', primaryHeader: 'Title',
    description: 'Kinds of disciplinary action. Suspension and dismissal can also block the employee’s login.',
    fields: () => [
      name('Title'),
      { name: 'action_type', label: 'Action type', type: 'select', required: true, options: ACTION_TYPES },
      { name: 'block_login', label: 'Block login', type: 'checkbox', help: 'Not available for warnings.', disabledIf: (v) => v.action_type === 'warning' },
    ],
    columns: [
      { key: 'action_type', header: 'Action Type', width: 150, text: (r) => labelOf(ACTION_TYPES, (r as DisciplinaryActionType).action_type),
        cell: (r) => { const t = (r as DisciplinaryActionType).action_type; return <Badge tone={t === 'warning' ? 'neutral' : 'danger'}>{labelOf(ACTION_TYPES, t)}</Badge>; } },
      { key: 'block_login', header: 'Login Block', width: 120, text: (r) => ((r as DisciplinaryActionType).block_login ? 'Yes' : 'No'), cell: (r) => yesNo((r as DisciplinaryActionType).block_login) },
    ],
  },
};

/** Empty form, or the row's values for editing. */
export function toFormValues(fields: ConfigField[], row?: AnyConfigRow): ConfigValues {
  const out: ConfigValues = {};
  for (const f of fields) {
    const v = row?.[f.name as keyof AnyConfigRow] as unknown;
    if (v === null || v === undefined) out[f.name] = f.type === 'color' ? '#e54f38' : emptyValue(f);
    else if (f.type === 'multiselect') out[f.name] = (v as NamedRef[]).map((s) => String(s.id));
    else if (f.type === 'lines') out[f.name] = v as string[];
    else if (f.type === 'checkbox') out[f.name] = Boolean(v);
    else out[f.name] = String(v);
  }
  return out;
}

/** Ids picked from a list → numbers; everything else as typed. */
const ID_FIELDS = new Set(['shift_id']);

/** Form values → API body. Hidden fields are sent empty so old values don't linger. */
export function toBody(fields: ConfigField[], values: ConfigValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const shown = !f.showIf || f.showIf(values);
    const v = shown ? values[f.name] : emptyValue(f);
    if (f.type === 'checkbox') out[f.name] = Boolean(v) && !f.disabledIf?.(values);
    else if (f.type === 'multiselect') out[f.name] = (v as string[]).map(Number);
    else if (f.type === 'lines') out[f.name] = (v as string[]).map((s) => s.trim()).filter(Boolean);
    else if (f.type === 'number') out[f.name] = String(v).trim() === '' ? null : Number(v);
    else if (ID_FIELDS.has(f.name)) out[f.name] = v ? Number(v) : null;
    else out[f.name] = String(v ?? '').trim();
  }
  return out;
}
