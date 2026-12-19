import { describe, expect, it } from 'vitest';
import { salaryComponentSchema } from '@/modules/payroll/submodules/configuration/schemas/salaryComponent.schema';

const base = { name: 'House Rent', kind: 'allowance', calc_type: 'percent_of_basic', value: '40', description: '', is_active: true } as const;
const messageOf = (input: object, field: string) => salaryComponentSchema.safeParse(input).error?.issues.find((issue) => issue.path[0] === field)?.message;

describe('salary component schema', () => {
  it('accepts a percent and a fixed amount', () => {
    expect(salaryComponentSchema.safeParse(base).success).toBe(true);
    expect(salaryComponentSchema.safeParse({ ...base, calc_type: 'fixed', value: '300.50' }).success).toBe(true);
    expect(salaryComponentSchema.safeParse({ ...base, calc_type: 'fixed', value: '0' }).success).toBe(true);
  });

  it('asks for the name and the value', () => {
    expect(messageOf({ ...base, name: '  ' }, 'name')).toBe('Enter the name');
    expect(messageOf({ ...base, value: '' }, 'value')).toBe('Enter the value');
  });

  it('a percent must be above 0 and at most 100; an amount cannot be negative', () => {
    expect(messageOf({ ...base, value: '0' }, 'value')).toBe('A percent must be above 0 and at most 100');
    expect(messageOf({ ...base, value: '101' }, 'value')).toBe('A percent must be above 0 and at most 100');
    expect(messageOf({ ...base, calc_type: 'fixed', value: '-5' }, 'value')).toBe('The value cannot be negative');
  });

  it('allows at most 2 decimals and only numbers', () => {
    expect(messageOf({ ...base, calc_type: 'fixed', value: '10.123' }, 'value')).toBe('Use at most 2 decimals');
    expect(messageOf({ ...base, calc_type: 'fixed', value: 'abc' }, 'value')).toBe('Enter the value as a number');
  });
});
