import { describe, expect, it } from 'vitest';
import { CONFIG, graceLabel, toBody, toFormValues } from '@/modules/employee/submodules/configuration/constants/configuration.config';

const OPTS = { shifts: [{ value: '1', label: 'Morning' }, { value: '2', label: 'Night' }], workTypes: [] };

describe('configuration form values', () => {
  it('turns a rotation into ordered step ids and back, skipping empty dropdowns', () => {
    const fields = CONFIG['rotating-shifts'].fields(OPTS, true);
    const values = toFormValues(fields, { id: 1, name: 'Rotation', steps: [{ id: 2, name: 'Night' }, { id: 1, name: 'Morning' }] });
    expect(values).toEqual({ name: 'Rotation', steps: ['2', '1'] });
    expect(toBody(fields, { ...values, steps: ['2', '1', ''] })).toEqual({ name: 'Rotation', steps: [2, 1] });
  });

  it('creates a schedule for several days, but edits one day', () => {
    const create = CONFIG['shift-schedules'].fields(OPTS, false);
    expect(toFormValues(create)).toMatchObject({ minimum_working_hours: '08:15', days: [] });
    const body = toBody(create, {
      shift_id: '2', days: ['monday', 'friday'], start_time: '22:00', end_time: '06:00', minimum_working_hours: '07:00',
      is_night_shift: true, auto_checkout: false, auto_checkout_time: '07:30',
    });
    // Hidden fields are sent empty (auto check-out time without auto check-out).
    expect(body).toMatchObject({ shift_id: 2, days: ['monday', 'friday'], is_night_shift: true, auto_checkout: false, auto_checkout_time: '' });
    expect(CONFIG['shift-schedules'].fields(OPTS, true).map((settingsField) => settingsField.name)).toContain('day');
  });

  it('keeps dropdown options only for dropdown fields, and new fields start active', () => {
    const fields = CONFIG['additional-info-fields'].fields(OPTS, false);
    expect(toFormValues(fields)).toMatchObject({ field_type: 'text', is_active: true, sort_order: '0' });
    expect(toBody(fields, { name: 'Size', field_type: 'select', options: [' S', '', 'M '], sort_order: '2' })).toMatchObject({ options: ['S', 'M'], sort_order: 2 });
    expect(toBody(fields, { name: 'Note', field_type: 'text', options: ['S'] }).options).toEqual([]);
  });

  it('never sends a login block for a warning, and grace time as minutes or none', () => {
    const disc = CONFIG['disciplinary-action-types'].fields(OPTS, false);
    expect(toBody(disc, { name: 'Verbal', action_type: 'warning', block_login: true }).block_login).toBe(false);
    expect(toBody(disc, { name: 'Out', action_type: 'suspension', block_login: true }).block_login).toBe(true);
    const shift = CONFIG.shifts.fields(OPTS, false);
    expect(toBody(shift, { name: 'Flex', grace_minutes: '' }).grace_minutes).toBeNull();
    expect(toBody(shift, { name: 'Flex', grace_minutes: '15' }).grace_minutes).toBe(15);
    expect(graceLabel(15)).toBe('00:15:00 - Hours');
    expect(graceLabel(90)).toBe('01:30:00 - Hours');
  });
});
