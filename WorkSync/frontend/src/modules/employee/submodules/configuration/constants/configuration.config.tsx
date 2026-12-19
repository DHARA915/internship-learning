import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { ListGroup } from '@/components/common/GroupedList';
import type { RecordDetails } from '@/components/common/record-list';
import type { Option } from '@/components/common/form-field/fields/Types';
import { AdditionalInfoFieldStatus } from '../components/AdditionalInfoFieldStatus';
import type {
  AdditionalInfoField, AnyConfigRow, ConfigType, DisciplinaryActionType, EmployeeTag, Rotation, Shift, ShiftSchedule,
} from '../types/configuration.types';

/** Dropdown lists the forms use (from the employee lookups). */
export interface ConfigOptions { shifts: Option[]; workTypes: Option[] }

/** The list side of a Configuration tab (columns, grouping, details); each tab's form is its own bespoke dialog. */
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
  /** Clicking a row opens Horilla's "Details" view. */
  details?: RecordDetails<AnyConfigRow>;
}

export const WEEK_DAYS: Option[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  .map((day) => ({ value: day, label: day[0]!.toUpperCase() + day.slice(1) }));
export const ACTION_TYPES: Option[] = [{ value: 'warning', label: 'Warning' }, { value: 'suspension', label: 'Suspension' }, { value: 'dismissal', label: 'Dismissal' }];
export const FIELD_TYPES: Option[] = [{ value: 'text', label: 'Text' }, { value: 'number', label: 'Number' }, { value: 'date', label: 'Date' }, { value: 'select', label: 'Dropdown' }];
const labelOf = (list: Option[], value: string) => list.find((option) => option.value === value)?.label ?? value;
const yesNo = (enabled: boolean) => (enabled ? 'Yes' : 'No');

/** 15 → "00:15:00 - Hours" (Horilla grace time). */
export const graceLabel = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00 - Hours`;
export const GRACE_TIMES: Option[] = Array.from({ length: 24 }, (_, index) => (index + 1) * 5).map((match) => ({ value: String(match), label: graceLabel(match) }));
/** Each weekday's `Badge` tone (Horilla shift schedule: MO, TU, WE ... each in its own colour). */
const DAY_TONE: Record<string, BadgeTone> = {
  monday: 'teal', tuesday: 'purple', wednesday: 'danger', thursday: 'success', friday: 'pink', saturday: 'warning', sunday: 'info',
};
const dayBadge = (day: string, size: 'round' | 'roundLg' = 'round') => (
  <Badge aria-hidden tone={DAY_TONE[day] ?? 'neutral'} size={size}>{day.slice(0, 2).toUpperCase()}</Badge>
);
const dayCell = (row: AnyConfigRow) => {
  const day = (row as ShiftSchedule).day;
  return <span className="inline-flex items-center gap-1.5">{dayBadge(day)}{labelOf(WEEK_DAYS, day)}</span>;
};
/** "18:00" → "18:00:00" (Horilla shows seconds). */
const withSeconds = (text: string) => (text.length === 5 ? `${text}:00` : text);

/** Rotating shift / work type list columns: "Shift 1", "Shift 2" and the rest as "Additional Shifts". */
const rotationColumns = (item: string, plural: string): Pick<TabConfig, 'columns' | 'primaryHeader' | 'chooseColumns'> => ({
  primaryHeader: 'Title', chooseColumns: true,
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
    columns: [{ key: 'grace_minutes', header: 'Grace Time', width: 200,
      text: (row) => { const graceMinutes = (row as Shift).grace_minutes; return graceMinutes ? graceLabel(graceMinutes) : 'Nil'; } }],
  },
  'shift-schedules': {
    tab: 'Shift Schedule', title: 'Shift Schedule', noun: 'Shift Schedule', formNoun: 'Employee Shift Schedule', primaryHeader: 'Day', unsorted: true,
    primaryText: (row) => labelOf(WEEK_DAYS, (row as ShiftSchedule).day), primaryCell: dayCell, chooseColumns: true,
    description: 'Configure day-wise schedules linked to each shift.',
    columns: [
      { key: 'end_time', header: 'End Time', width: 120, text: (row) => withSeconds((row as ShiftSchedule).end_time) },
      { key: 'minimum_working_hours', header: 'Minimum Working Hours', width: 120, text: (row) => (row as ShiftSchedule).minimum_working_hours },
      { key: 'start_time', header: 'Start Time', width: 120, text: (row) => withSeconds((row as ShiftSchedule).start_time) },
      { key: 'auto_checkout', header: 'Auto Check Out', width: 120, text: (row) => yesNo((row as ShiftSchedule).auto_checkout) },
    ],
    groupBy: (row) => ({ key: String((row as ShiftSchedule).shift_id), label: (row as ShiftSchedule).shift_name }),
    details: {
      badge: (row) => dayBadge((row as ShiftSchedule).day, 'roundLg'),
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
    ...rotationColumns('Shift', 'Shifts'),
  },
  'work-types': {
    tab: 'Work Type', title: 'Work Type', noun: 'Work Type', primaryHeader: 'Work Type',
    description: 'Define work modes such as office, remote, or hybrid.',
  },
  'rotating-work-types': {
    tab: 'Rotating Work Type', title: 'Rotating Work Type', noun: 'Rotating Work Type',
    description: 'Set up rotating work type patterns for employees.',
    ...rotationColumns('Work Type', 'Work Types'),
  },
  'employee-types': {
    tab: 'Employee Type', title: 'Employee Type', noun: 'Employee Type', primaryHeader: 'Employee Type',
    description: 'Manage employee categories such as permanent or contract.',
  },
  'employee-tags': {
    tab: 'Employee Tags', title: 'Employee Tags', noun: 'Employee Tag', primaryHeader: 'Title', unsorted: true,
    description: 'Create tags used to group and filter employees.',
    columns: [{
      key: 'color', header: 'Color', width: 200, text: (row) => (row as EmployeeTag).color,
      cell: (row) => <span className="inline-block size-6 rounded-full align-middle" style={{ backgroundColor: (row as EmployeeTag).color }} aria-label={(row as EmployeeTag).color} />,
    }],
  },
  'additional-info-fields': {
    tab: 'Additional Info Fields', title: 'Additional Info Fields', noun: 'Additional Info Field', primaryHeader: 'Label', unsorted: true,
    description: 'Fields Added Here Appear On The Additional Info Tab Of Every Employee.',
    columns: [
      { key: 'field_type', header: 'Type', width: 120, text: (row) => labelOf(FIELD_TYPES, (row as AdditionalInfoField).field_type) },
      { key: 'help_text', header: 'Help Text', width: 220, text: (row) => (row as AdditionalInfoField).help_text },
      { key: 'is_required', header: 'Required', width: 100, text: (row) => yesNo((row as AdditionalInfoField).is_required) },
      {
        key: 'is_active', header: 'Status', width: 150, text: (row) => ((row as AdditionalInfoField).is_active ? 'Active' : 'Inactive'),
        cell: (row) => <AdditionalInfoFieldStatus row={row as AdditionalInfoField} />,
      },
      { key: 'sort_order', header: 'Order', width: 80, text: (row) => String((row as AdditionalInfoField).sort_order) },
    ],
  },
  'disciplinary-action-types': {
    tab: 'Disciplinary Action Type', title: 'Disciplinary Action Type', noun: 'Action Type', primaryHeader: 'Title',
    description: 'Define disciplinary action types used when recording employee incidents.',
    columns: [
      { key: 'action_type', header: 'Type', width: 160, text: (row) => labelOf(ACTION_TYPES, (row as DisciplinaryActionType).action_type) },
      { key: 'block_login', header: 'Login Block', width: 160, text: (row) => yesNo((row as DisciplinaryActionType).block_login) },
    ],
  },
};
