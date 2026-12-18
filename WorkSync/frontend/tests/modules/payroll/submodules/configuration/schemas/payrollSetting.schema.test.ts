import { describe, expect, it } from 'vitest';
import { payrollSettingSchema } from '@/modules/payroll/submodules/configuration/schemas/payrollSetting.schema';

const message = (value: string) => {
  const result = payrollSettingSchema.safeParse({ overtime_multiplier: value });
  return result.success ? null : result.error.issues[0]?.message;
};

describe('payroll settings form rules (mirror the server)', () => {
  it('accepts 1 to 5 with up to 2 decimals', () => {
    for (const value of ['1', '1.5', '2.25', '5']) expect(message(value)).toBeNull();
  });
  it('says what is wanted for a missing, non-numeric, low, high or over-precise value', () => {
    expect(message('')).toMatch(/Enter the overtime multiplier/);
    expect(message('abc')).toMatch(/as a number/);
    expect(message('0.9')).toMatch(/below 1/);
    expect(message('5.5')).toMatch(/above 5/);
    expect(message('1.234')).toMatch(/2 decimals/);
  });
});
