import { describe, expect, it } from 'vitest';
import { CONFIG, toBody, toFormValues } from './configuration.config';

const OPTS = { shifts: [{ value: '1', label: 'Morning' }, { value: '2', label: 'Night' }], workTypes: [] };

describe('configuration form values', () => {
  it('turns a rotation into ordered step ids and back', () => {
    const fields = CONFIG['rotating-shifts'].fields(OPTS);
    const values = toFormValues(fields, { id: 1, name: 'Rotation', steps: [{ id: 2, name: 'Night' }, { id: 1, name: 'Morning' }] });
    expect(values).toEqual({ name: 'Rotation', steps: ['2', '1'] });
    expect(toBody(fields, values)).toEqual({ name: 'Rotation', steps: [2, 1] });
  });

  it('sends hidden fields empty (auto check-out time without auto check-out)', () => {
    const fields = CONFIG['shift-schedules'].fields(OPTS);
    const body = toBody(fields, {
      shift_id: '2', day: 'monday', start_time: '22:00', end_time: '06:00', minimum_working_hours: '07:00',
      is_night_shift: true, auto_checkout: false, auto_checkout_time: '07:30',
    });
    expect(body).toMatchObject({ shift_id: 2, is_night_shift: true, auto_checkout: false, auto_checkout_time: '' });
  });

  it('keeps dropdown options only for dropdown fields, trimmed and without blank lines', () => {
    const fields = CONFIG['additional-info-fields'].fields(OPTS);
    expect(toBody(fields, { name: 'Size', field_type: 'select', is_required: false, options: [' S', '', 'M '] }).options).toEqual(['S', 'M']);
    expect(toBody(fields, { name: 'Note', field_type: 'text', is_required: false, options: ['S'] }).options).toEqual([]);
  });

  it('never sends a login block for a warning, and empty grace time as none', () => {
    const disc = CONFIG['disciplinary-action-types'].fields(OPTS);
    expect(toBody(disc, { name: 'Verbal', action_type: 'warning', block_login: true }).block_login).toBe(false);
    expect(toBody(CONFIG.shifts.fields(OPTS), { name: 'Flex', grace_minutes: '' }).grace_minutes).toBeNull();
  });
});
