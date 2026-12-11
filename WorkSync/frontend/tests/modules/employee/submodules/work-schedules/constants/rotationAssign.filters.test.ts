import { describe, expect, it } from 'vitest';
import { GROUP_BY, rotationFilterSections } from '@/modules/employee/submodules/work-schedules/constants/rotationAssign.filters';
import { ROTATION_CONFIG } from '@/modules/employee/submodules/work-schedules/constants/rotationAssign.config';
import type { RotationAssign } from '@/modules/employee/submodules/work-schedules/types/rotationAssign.types';

const row = { employee: { name: 'Priya', department: 'HR', job_position: null }, rotation: { name: 'Day / Evening Rotation' }, based_on: 'weekend' } as RotationAssign;

describe('rotation assign filters', () => {
  it('uses the shift wording for shifts and the work type wording for work types', () => {
    const fields = (key: 'shift' | 'work_type') => rotationFilterSections(key, undefined, undefined).flatMap((filterSection) => filterSection.fields).map((filterField) => filterField.label);
    expect(fields('shift')).toEqual(expect.arrayContaining(['Rotating Shift', 'Current Shift', 'Next Shift', 'Based On', 'Next Switch']));
    expect(fields('work_type')).toEqual(expect.arrayContaining(['Rotating Work Type', 'Current Work Type', 'Next Work Type']));
    expect(ROTATION_CONFIG.work_type.perms.view).toBe('employee.rotating_work_type.view');
  });

  it('groups in the browser', () => {
    expect(GROUP_BY.employee!.of(row)).toBe('Priya');
    expect(GROUP_BY.based_on!.of(row)).toBe('Weekend');
    expect(GROUP_BY.job_position!.of(row)).toBe('None');
  });
});
