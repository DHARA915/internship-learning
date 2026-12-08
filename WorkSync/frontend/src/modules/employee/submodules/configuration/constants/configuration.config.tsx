import type { ReactNode } from 'react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { ListGroup } from '@/components/common/GroupedList';
import { emptyValue, type SettingsDetails, type SettingsField, type SettingsStep, type SettingsValues } from '@/components/common/settings-list';
import type { Option } from '@/components/common/form-field/fields/Types';
import type {
  AdditionalInfoField, AnyConfigRow, ConfigType, DisciplinaryActionType, EmployeeTag, NamedRef, Rotation, Shift, ShiftSchedule,
} from '../types/configuration.types';

/** Dropdown lists the forms use (from the employee lookups). */
export interface ConfigOptions { shifts: Option[]; workTypes: Option[] }

export interface TabConfig {
  /** Tab label (Horilla). */
  tab: string;
  /** Panel title (Horilla: "Employee Shift" on the Shift tab). */
  title: string;
  /** Singular, for messages ("Shift created successfully."). */
  noun: string;
  /** Singular in the dialog title when it differs ("Create Employee Shift Schedule"). */
  formNoun?: string;
  description: string;
  /** The form's fields; `editing` is true in the Update dialog. */
  fields: (configOptions: ConfigOptions, editing: boolean) => SettingsField[];
  /** Wizard steps of the form (fields pick theirs with `step`). */
  steps?: SettingsStep[];
  /** Header of the first column (its cell is the row name, or `primaryText`). */
  primaryHeader: string;
  primaryText?: (row: AnyConfigRow) => string;
  primaryCell?: (row: AnyConfigRow) => ReactNode;
  /** No sort arrows on the first column (Horilla lists that keep their own order). */
  unsorted?: boolean;
  columns?: DataTableColumn<AnyConfigRow>[];
  groupBy?: (row: AnyConfigRow) => ListGroup;
  /** Show the "Columns" chooser in the Actions header (Horilla Shift Schedule / rotations). */
  chooseColumns?: boolean;
  /** Fields kept after "Save And Add Another" (e.g. the shift and hours, to add other days). */
  keepOnAddAnother?: string[];
  /** Clicking a row opens Horilla's "Details" view. */
  details?: SettingsDetails<AnyConfigRow>;
}

export const WEEK_DAYS: Option[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  .map((day) => ({ value: day, label: day[0]!.toUpperCase() + day.slice(1) }));
const ACTION_TYPES: Option[] = [{ value: 'warning', label: 'Warning' }, { value: 'suspension', label: 'Suspension' }, { value: 'dismissal', label: 'Dismissal' }];
const FIELD_TYPES: Option[] = [{ value: 'text', label: 'Text' }, { value: 'number', label: 'Number' }, { value: 'date', label: 'Date' }, { value: 'select', label: 'Dropdown' }];
const labelOf = (list: Option[], value: string) => list.find((option) => option.value === value)?.label ?? value;
const yesNo = (enabled: boolean) => (enabled ? 'Yes' : 'No');

/** 15 → "00:15:00 - Hours" (Horilla grace time). */
export const graceLabel = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00 - Hours`;
const GRACE_TIMES: Option[] = Array.from({ length: 24 }, (_, index) => (index + 1) * 5).map((match) => ({ value: String(match), label: graceLabel(match) }));
/** Each weekday's badge colour (Horilla shift schedule: MO, TU, WE … in their own colour). */
const DAY_COLORS: Record<string, string> = {
  monday: 'bg-cyan-500 text-white', tuesday: 'bg-purple-600 text-white', wednesday: 'bg-red-500 text-white', thursday: 'bg-green-600 text-white',
  friday: 'bg-pink-100 text-pink-700', saturday: 'bg-amber-500 text-white', sunday: 'bg-blue-600 text-white',
};
const dayBadge = (day: string, size = 'size-6 text-[10px]') => (
  <span aria-hidden className={`grid ${size} shrink-0 place-items-center rounded-full font-medium ${DAY_COLORS[day] ?? 'bg-muted'}`}>
    {day.slice(0, 2).toUpperCase()}
  </span>
);
const dayCell = (row: AnyConfigRow) => {
  const day = (row as ShiftSchedule).day;
  return <span className="inline-flex items-center gap-1.5">{dayBadge(day)}{labelOf(WEEK_DAYS, day)}</span>;
};
/** "18:00" → "18:00:00" (Horilla shows seconds). */
const withSeconds = (text: string) => (text.length === 5 ? `${text}:00` : text);

const name = (label: string, step?: number): SettingsField => ({ name: 'name', label, type: 'text', required: true, maxLength: 100, wide: step === undefined, step });

/** Rotating shift / work type: "Shift 1", "Shift 2" and the rest as "Additional Shifts". */
const rotation = (item: string, plural: string, options: (configOptions: ConfigOptions) => Option[]): Pick<TabConfig, 'fields' | 'columns' | 'primaryHeader' | 'chooseColumns'> => ({
  primaryHeader: 'Title', chooseColumns: true,
  fields: (configOptions) => [
    { ...name('Name'), placeholder: 'Name' },
    { name: 'steps', label: item, type: 'selects', required: true, min: 2, max: 10, options: options(configOptions), addLabel: `Add more ${item.toLowerCase()}..` },
  ],
  columns: [
    { key: 'step1', header: `${item} 1`, width: 160, text: (row) => (row as Rotation).steps[0]?.name },
    { key: 'step2', header: `${item} 2`, width: 160, text: (row) => (row as Rotation).steps[1]?.name },
    { key: 'more', header: `Additional ${plural}`, width: 200, text: (row) => (row as Rotation).steps.slice(2).map((step) => step.name).join(', ') },
  ],
});

export const CONFIG_TABS: ConfigType[] = [
  'shifts', 'shift-schedules', 'rotating-shifts', 'work-types', 'rotating-work-types',
  'employee-types', 'employee-tags', 'additional-info-fields', 'disciplinary-action-types',
];

export const CONFIG: Record<ConfigType, TabConfig> = {
  shifts: {
    tab: 'Shift', title: 'Employee Shift', noun: 'Shift', primaryHeader: 'Shift',
    description: 'Create and manage shift definitions used across the organization.',
    fields: () => [
      { ...name('Employee Shift'), placeholder: 'Employee Shift' },
      { name: 'grace_minutes', label: 'Grace Time', type: 'select', options: GRACE_TIMES, wide: true,
        help: 'How late an employee may check in before it counts as late.' },
    ],
    columns: [{ key: 'grace_minutes', header: 'Grace Time', width: 200,
      text: (row) => { const graceMinutes = (row as Shift).grace_minutes; return graceMinutes ? graceLabel(graceMinutes) : 'Nil'; } }],
  },
  'shift-schedules': {
    tab: 'Shift Schedule', title: 'Shift Schedule', noun: 'Shift Schedule', formNoun: 'Employee Shift Schedule', primaryHeader: 'Day', unsorted: true,
    primaryText: (row) => labelOf(WEEK_DAYS, (row as ShiftSchedule).day), primaryCell: dayCell, chooseColumns: true,
    description: 'Configure day-wise schedules linked to each shift.',
    keepOnAddAnother: ['shift_id', 'start_time', 'end_time', 'minimum_working_hours', 'is_night_shift', 'auto_checkout', 'auto_checkout_time'],
    fields: (configOptions, editing) => [
      { name: 'shift_id', label: 'Shift', type: 'select', required: true, options: configOptions.shifts },
      { name: 'minimum_working_hours', label: 'Minimum Working Hours', type: 'text', required: true, maxLength: 5, defaultValue: '08:15', placeholder: 'HH:MM' },
      { name: 'start_time', label: 'Start Time', type: 'time', required: true },
      { name: 'end_time', label: 'End Time', type: 'time', required: true },
      { name: 'is_night_shift', label: 'Night Shift', type: 'switch' },
      { name: 'auto_checkout', label: 'Enable Automatic Check Out', type: 'switch', help: 'Checks employees out automatically at the time below if they forget.' },
      { name: 'auto_checkout_time', label: 'Automatic Check Out Time', type: 'time', required: true, wide: true, showIf: (settingsValues) => Boolean(settingsValues.auto_checkout) },
      editing
        ? { name: 'day', label: 'Day', type: 'select', required: true, options: WEEK_DAYS, wide: true }
        : { name: 'days', label: 'Day', type: 'multiselect', required: true, options: WEEK_DAYS, wide: true },
    ],
    columns: [
      { key: 'end_time', header: 'End Time', width: 120, text: (row) => withSeconds((row as ShiftSchedule).end_time) },
      { key: 'minimum_working_hours', header: 'Minimum Working Hours', width: 120, text: (row) => (row as ShiftSchedule).minimum_working_hours },
      { key: 'start_time', header: 'Start Time', width: 120, text: (row) => withSeconds((row as ShiftSchedule).start_time) },
      { key: 'auto_checkout', header: 'Auto Check Out', width: 120, text: (row) => yesNo((row as ShiftSchedule).auto_checkout) },
    ],
    groupBy: (row) => ({ key: String((row as ShiftSchedule).shift_id), label: (row as ShiftSchedule).shift_name }),
    details: {
      badge: (row) => dayBadge((row as ShiftSchedule).day, 'size-10 text-xs'),
      title: (row) => labelOf(WEEK_DAYS, (row as ShiftSchedule).day),
      subtitle: (row) => (row as ShiftSchedule).shift_name,
      fields: (row) => {
        const shiftSchedule = row as ShiftSchedule;
        return [
          ['Start Time', withSeconds(shiftSchedule.start_time)], ['End Time', withSeconds(shiftSchedule.end_time)],
          ['Minimum Working Hours', shiftSchedule.minimum_working_hours], ['Night Shift', yesNo(shiftSchedule.is_night_shift)],
          ['Auto Check Out', yesNo(shiftSchedule.auto_checkout)],
          ...(shiftSchedule.auto_checkout && shiftSchedule.auto_checkout_time ? [['Automatic Check Out Time', withSeconds(shiftSchedule.auto_checkout_time)] as [string, string]] : []),
        ];
      },
    },
  },
  'rotating-shifts': {
    tab: 'Rotating Shift', title: 'Rotating Shift', noun: 'Rotating Shift',
    description: 'Set up rotating shift patterns for employees.',
    ...rotation('Shift', 'Shifts', (configOptions) => configOptions.shifts),
  },
  'work-types': {
    tab: 'Work Type', title: 'Work Type', noun: 'Work Type', primaryHeader: 'Work Type',
    description: 'Define work modes such as office, remote, or hybrid.',
    fields: () => [{ ...name('Work Type'), placeholder: 'Work Type' }],
  },
  'rotating-work-types': {
    tab: 'Rotating Work Type', title: 'Rotating Work Type', noun: 'Rotating Work Type',
    description: 'Set up rotating work type patterns for employees.',
    ...rotation('Work Type', 'Work Types', (configOptions) => configOptions.workTypes),
  },
  'employee-types': {
    tab: 'Employee Type', title: 'Employee Type', noun: 'Employee Type', primaryHeader: 'Employee Type',
    description: 'Manage employee categories such as permanent or contract.',
    fields: () => [{ ...name('Employee Type'), placeholder: 'Employee Type' }],
  },
  'employee-tags': {
    tab: 'Employee Tags', title: 'Employee Tags', noun: 'Employee Tag', primaryHeader: 'Title', unsorted: true,
    description: 'Create tags used to group and filter employees.',
    fields: () => [{ ...name('Title'), placeholder: 'Title' }, { name: 'color', label: 'Color', type: 'color', required: true, wide: true, defaultValue: '#000000' }],
    columns: [{
      key: 'color', header: 'Color', width: 200, text: (row) => (row as EmployeeTag).color,
      cell: (row) => <span className="inline-block size-6 rounded-full align-middle" style={{ backgroundColor: (row as EmployeeTag).color }} aria-label={(row as EmployeeTag).color} />,
    }],
  },
  'additional-info-fields': {
    tab: 'Additional Info Fields', title: 'Additional Info Fields', noun: 'Additional Info Field', primaryHeader: 'Label', unsorted: true,
    description: 'Fields Added Here Appear On The Additional Info Tab Of Every Employee.',
    steps: [{ title: 'Field', hint: 'Label, type and options.' }, { title: 'Order', hint: 'Where it sits among the others.' }],
    fields: () => [
      { ...name('Label', 0), placeholder: 'Label' },
      { name: 'field_type', label: 'Type', type: 'select', required: true, options: FIELD_TYPES, defaultValue: 'text', step: 0 },
      { name: 'help_text', label: 'Help Text', type: 'text', maxLength: 200, wide: true, step: 0, placeholder: 'Shown under the input to guide whoever fills it' },
      { name: 'options', label: 'Options', type: 'lines', wide: true, step: 0, placeholder: 'One option per line', help: 'The choices in the dropdown, one per line (at least 2).',
        showIf: (settingsValues) => settingsValues.field_type === 'select' },
      { name: 'is_required', label: 'Required', type: 'switch', step: 0 },
      { name: 'is_active', label: 'Active', type: 'switch', step: 0, defaultValue: true },
      { name: 'sort_order', label: 'Order', type: 'number', wide: true, step: 1, defaultValue: '0', placeholder: '0',
        help: 'Lower numbers come first on the Additional Info tab (0–999).' },
    ],
    columns: [
      { key: 'field_type', header: 'Type', width: 120, text: (row) => labelOf(FIELD_TYPES, (row as AdditionalInfoField).field_type) },
      { key: 'help_text', header: 'Help Text', width: 220, text: (row) => (row as AdditionalInfoField).help_text },
      { key: 'is_required', header: 'Required', width: 100, text: (row) => yesNo((row as AdditionalInfoField).is_required) },
      { key: 'is_active', header: 'Active', width: 100, text: (row) => yesNo((row as AdditionalInfoField).is_active) },
      { key: 'sort_order', header: 'Order', width: 80, text: (row) => String((row as AdditionalInfoField).sort_order) },
    ],
  },
  'disciplinary-action-types': {
    tab: 'Disciplinary Action Type', title: 'Disciplinary Action Type', noun: 'Action Type', primaryHeader: 'Title',
    description: 'Define disciplinary action types used when recording employee incidents.',
    fields: () => [
      { ...name('Title'), placeholder: 'Title' },
      { name: 'action_type', label: 'Action Type', type: 'select', required: true, options: ACTION_TYPES, placeholder: '---------', wide: true },
      { name: 'block_login', label: 'Login Block', type: 'switch', wide: true, help: 'Stops the employee from logging in while this action applies.',
        showIf: (settingsValues) => !!settingsValues.action_type && settingsValues.action_type !== 'warning' },
    ],
    columns: [
      { key: 'action_type', header: 'Type', width: 160, text: (row) => labelOf(ACTION_TYPES, (row as DisciplinaryActionType).action_type) },
      { key: 'block_login', header: 'Login Block', width: 160, text: (row) => yesNo((row as DisciplinaryActionType).block_login) },
    ],
  },
};

/** Empty form (with the fields' defaults), or the row's values for editing. */
export function toFormValues(fields: SettingsField[], row?: AnyConfigRow): SettingsValues {
  const out: SettingsValues = {};
  for (const settingsField of fields) {
    const value = row?.[settingsField.name as keyof AnyConfigRow] as unknown;
    if (value === null || value === undefined) out[settingsField.name] = row ? emptyValue(settingsField) : (settingsField.defaultValue ?? emptyValue(settingsField));
    else if (settingsField.type === 'multiselect' || settingsField.type === 'selects') out[settingsField.name] = (value as NamedRef[]).map((namedRef) => String(namedRef.id));
    else if (settingsField.type === 'lines') out[settingsField.name] = value as string[];
    else if (settingsField.type === 'checkbox' || settingsField.type === 'switch') out[settingsField.name] = Boolean(value);
    else out[settingsField.name] = String(value);
  }
  return out;
}

/** Ids picked from a list → numbers; everything else as typed. */
const ID_FIELDS = new Set(['shift_id', 'grace_minutes']);

/** Form values → API body. Hidden fields are sent empty so old values don't linger. */
export function toBody(fields: SettingsField[], values: SettingsValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const settingsField of fields) {
    const shown = !settingsField.showIf || settingsField.showIf(values);
    const settingsValue = shown ? values[settingsField.name] : emptyValue(settingsField);
    if (settingsField.type === 'checkbox' || settingsField.type === 'switch') out[settingsField.name] = Boolean(settingsValue) && !settingsField.disabledIf?.(values);
    else if (settingsField.name === 'days') out[settingsField.name] = settingsValue as string[];
    else if (settingsField.type === 'multiselect' || settingsField.type === 'selects') out[settingsField.name] = (settingsValue as string[]).filter(Boolean).map(Number);
    else if (settingsField.type === 'lines') out[settingsField.name] = (settingsValue as string[]).map((text) => text.trim()).filter(Boolean);
    else if (settingsField.type === 'number') out[settingsField.name] = String(settingsValue).trim() === '' ? null : Number(settingsValue);
    else if (ID_FIELDS.has(settingsField.name)) out[settingsField.name] = settingsValue ? Number(settingsValue) : null;
    else out[settingsField.name] = String(settingsValue ?? '').trim();
  }
  return out;
}
