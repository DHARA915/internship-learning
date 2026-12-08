import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import type { BasedOn, RotationKind } from '../types/rotationAssign.types';

/** Everything that differs between Rotating Shift Assign and Rotating Work Type Assign. */
export const ROTATION_CONFIG = {
  shift: {
    title: 'Rotating Shift Assigns', noun: 'Rotating shift assign', rotationLabel: 'Rotating Shift', currentLabel: 'Current Shift', nextLabel: 'Next Shift',
    item: 'shift', perms: P.rotatingShift, columnsKey: PREFERENCE_KEYS.rotatingShiftColumns, configTab: 'rotating-shifts',
  },
  work_type: {
    title: 'Rotating Work Type Assigns', noun: 'Rotating work type assign', rotationLabel: 'Rotating Work Type', currentLabel: 'Current Work Type', nextLabel: 'Next Work Type',
    item: 'work type', perms: P.rotatingWorkType, columnsKey: PREFERENCE_KEYS.rotatingWorkTypeColumns, configTab: 'rotating-work-types',
  },
} as const satisfies Record<RotationKind, object>;

export const BASED_ON: { value: BasedOn; label: string }[] = [
  { value: 'after', label: 'After' },
  { value: 'weekend', label: 'Weekend' },
  { value: 'monthly', label: 'Monthly' },
];
export const BASED_ON_LABEL: Record<BasedOn, string> = { after: 'After', weekend: 'Weekend', monthly: 'Monthly' };

export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((date) => ({ value: date, label: date.charAt(0).toUpperCase() + date.slice(1) }));
export const MONTH_DAYS = [
  ...Array.from({ length: 31 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) })),
  { value: 'last', label: 'Last day' },
];

/** Sentinel option at the end of the Rotating Shift list: opens the Create window (Horilla). */
export const CREATE_ROTATION = '__create__';
