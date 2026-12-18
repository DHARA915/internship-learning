import { describe, expect, it } from 'vitest';
import { emptyMarkPaid, markPaidSchema } from '@/modules/payroll/submodules/payslips/schemas/markPaid.schema';

describe('mark paid rules', () => {
  it('starts on today and accepts it', () => expect(markPaidSchema.safeParse(emptyMarkPaid()).success).toBe(true));
  it('asks for the date', () => expect(markPaidSchema.safeParse({ paid_on: '' }).error?.issues[0]?.message).toMatch(/Enter the date/));
  it('refuses a date in the future and says why', () => {
    expect(markPaidSchema.safeParse({ paid_on: '2999-01-01' }).error?.issues[0]?.message).toMatch(/can't be in the future/);
  });
});
