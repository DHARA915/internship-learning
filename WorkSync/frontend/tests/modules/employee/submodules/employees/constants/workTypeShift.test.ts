import { describe, expect, it } from 'vitest';
import { SUBS, WORK_TYPE_SHIFT_PERMISSIONS } from '@/modules/employee/submodules/employees/constants/workTypeShift';

describe('Work Type & Shift profile tab', () => {
  it('has Horilla\'s five sections, each behind its own view permission', () => {
    expect(SUBS.map((sub) => sub.label)).toEqual(['Work Type Request', 'Rotating Work Type', 'Shift Request', 'Shift Allocation', 'Rotating Shift']);
    expect(Object.fromEntries(SUBS.map((sub) => [sub.id, sub.permission]))).toMatchObject({
      'work-type-request': 'employee.work_type_request.view', 'shift-request': 'employee.shift_request.view', 'shift-allocation': 'employee.shift_request.view',
      'rotating-shift': 'employee.rotating_shift.view', 'rotating-work-type': 'employee.rotating_work_type.view',
    });
  });

  it('opens the tab when any one of them may be viewed', () => {
    expect(WORK_TYPE_SHIFT_PERMISSIONS).toHaveLength(4);
    expect(new Set(WORK_TYPE_SHIFT_PERMISSIONS).size).toBe(4);
  });
});
