import { describe, expect, it } from 'vitest';
import { personalSchema } from '@/modules/employee/submodules/employees/schemas/employee.schema';

const zipProblem = (zip: string) => {
  const result = personalSchema.shape.zip.safeParse(zip);
  return result.success ? null : result.error.issues[0]!.message;
};

describe('employee form zip code', () => {
  it('is required and takes digits only (4 to 10)', () => {
    expect(zipProblem('')).toBe('This field is required');
    for (const zip of ['56A001', '560 001', '560-001', '123', '12345678901']) expect(zipProblem(zip)).toBe('Enter the zip code using digits only (4 to 10 digits)');
    expect(zipProblem('73001')).toBeNull();
  });
});
