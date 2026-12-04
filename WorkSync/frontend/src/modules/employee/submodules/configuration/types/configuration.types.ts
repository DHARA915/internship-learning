/** Employee → Configuration lists (URL ?tab= value = API type). */
export type ConfigType =
  | 'shifts' | 'shift-schedules' | 'rotating-shifts' | 'work-types' | 'rotating-work-types'
  | 'employee-types' | 'employee-tags' | 'additional-info-fields' | 'disciplinary-action-types';

export type WeekDay = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
export type ActionType = 'warning' | 'suspension' | 'dismissal';
export type FieldType = 'text' | 'number' | 'date' | 'select';

export interface NamedRef { id: number; name: string }

export interface Shift { id: number; name: string; grace_minutes: number | null }
export interface ShiftSchedule {
  id: number; name: string; shift_id: number; shift_name: string; day: WeekDay;
  /** "HH:MM" */
  start_time: string; end_time: string; minimum_working_hours: string;
  is_night_shift: boolean; auto_checkout: boolean; auto_checkout_time: string | null;
}
/** Rotating shift / rotating work type: the steps in order. */
export interface Rotation { id: number; name: string; steps: NamedRef[] }
export interface NamedItem { id: number; name: string }
export interface EmployeeTag { id: number; name: string; color: string }
export interface AdditionalInfoField {
  id: number; name: string; field_type: FieldType; options: string[]; help_text: string | null;
  is_required: boolean; is_active: boolean; sort_order: number;
}
export interface DisciplinaryActionType { id: number; name: string; action_type: ActionType; block_login: boolean }

export interface ConfigRowMap {
  shifts: Shift; 'shift-schedules': ShiftSchedule; 'rotating-shifts': Rotation; 'work-types': NamedItem;
  'rotating-work-types': Rotation; 'employee-types': NamedItem; 'employee-tags': EmployeeTag;
  'additional-info-fields': AdditionalInfoField; 'disciplinary-action-types': DisciplinaryActionType;
}
export type ConfigRowOf<T extends ConfigType> = ConfigRowMap[T];
export type AnyConfigRow = ConfigRowMap[ConfigType];
export interface ConfigListParams { search?: string; order: 'asc' | 'desc' }
