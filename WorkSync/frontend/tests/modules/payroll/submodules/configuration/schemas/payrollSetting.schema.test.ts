import { describe, expect, it } from 'vitest';
import { payrollSettingSchema } from '@/modules/payroll/submodules/configuration/schemas/payrollSetting.schema';

const message = (value: string) => {
  const result = payrollSettingSchema.safeParse({ overtime_multiplier: value, employer_pf_percent: '12', gratuity_percent: '4.81' });
  return result.success ? null : result.error.issues[0]?.message;
};

describe('payroll settings form rules (mirror the server)', () => {
  it('accepts 1 to 5 with up to 2 decimals', () => {
    for (const value of ['1', '1.5', '2.25', '5']) expect(message(value)).toBeNull();
  });
  it('accepts rates from 0 to 100 with up to 2 decimals and refuses the rest', () => {
    const rate = (field: 'employer_pf_percent' | 'gratuity_percent', value: string) => {
      const result = payrollSettingSchema.safeParse({ overtime_multiplier: '1.5', employer_pf_percent: '12', gratuity_percent: '4.81', [field]: value });
      return result.success ? null : result.error.issues[0]?.message;
    };
    for (const value of ['0', '12', '4.81', '100']) expect(rate('gratuity_percent', value)).toBeNull();
    expect(rate('employer_pf_percent', '')).toMatch(/Enter the employer PF percent/);
    expect(rate('employer_pf_percent', '-1')).toMatch(/below 0/);
    expect(rate('employer_pf_percent', '101')).toMatch(/above 100/);
    expect(rate('gratuity_percent', '4.811')).toMatch(/2 decimals/);
    expect(rate('gratuity_percent', 'abc')).toMatch(/as a number/);
  });
  it('says what is wanted for a missing, non-numeric, low, high or over-precise value', () => {
    expect(message('')).toMatch(/Enter the overtime multiplier/);
    expect(message('abc')).toMatch(/as a number/);
    expect(message('0.9')).toMatch(/below 1/);
    expect(message('5.5')).toMatch(/above 5/);
    expect(message('1.234')).toMatch(/2 decimals/);
  });
});
