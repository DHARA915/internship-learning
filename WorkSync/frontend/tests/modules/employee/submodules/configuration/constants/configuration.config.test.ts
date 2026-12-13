import { describe, expect, it } from 'vitest';
import { CONFIG, graceLabel } from '@/modules/employee/submodules/configuration/constants/configuration.config';

describe('configuration list config', () => {
  it('gives the grace time label in hours:minutes:seconds', () => {
    expect(graceLabel(15)).toBe('00:15:00 - Hours');
    expect(graceLabel(90)).toBe('01:30:00 - Hours');
  });

  it('keeps the list-side data (title, noun, columns) for every tab; the form itself is now a bespoke dialog per tab', () => {
    expect(CONFIG.shifts.noun).toBe('Shift');
    expect(CONFIG['shift-schedules'].groupBy).toBeDefined();
    expect(CONFIG['rotating-shifts'].columns?.map((column) => column.key)).toEqual(['step1', 'step2', 'more']);
    expect(CONFIG['disciplinary-action-types'].columns?.map((column) => column.key)).toEqual(['action_type', 'block_login']);
  });
});
