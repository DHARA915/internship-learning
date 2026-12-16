import { describe, expect, it } from 'vitest';
import { personalSchema } from '../../../src/validators/employee/employee.employees.validator.js';
import { ORG_SCHEMAS } from '../../../src/validators/settings/settings.organization.validator.js';
import { ZIP_MESSAGE, ZIP_PATTERN } from '../../../src/utils/zipCode.js';

const BAD = ['56A001', '560 001', '560-001', '123', '12345678901', '5600.1'];

describe('zip code rule on the server', () => {
  it('accepts 4 to 10 digits only', () => {
    for (const zip of ['5600', '560001', '73001', '1234567890']) expect(ZIP_PATTERN.test(zip)).toBe(true);
    for (const zip of BAD) expect(ZIP_PATTERN.test(zip)).toBe(false);
  });

  it('is applied to an employee\'s address', () => {
    for (const zip of BAD) {
      const result = personalSchema.shape.zip.safeParse(zip);
      expect(result.success ? null : result.error.issues[0]!.message).toBe(ZIP_MESSAGE);
    }
    expect(personalSchema.shape.zip.safeParse('73001').success).toBe(true);
  });

  it('is applied to a company\'s address (which may be left empty)', () => {
    const company = (zip: string) => ORG_SCHEMAS.companies.safeParse({ name: 'Acme', is_hq: false, address: '', country: '', state: '', city: '', zip });
    for (const zip of BAD) {
      const result = company(zip);
      expect(result.success ? null : result.error.issues[0]!.message).toBe(ZIP_MESSAGE);
    }
    expect(company('94000').success).toBe(true);
    expect(company('').success).toBe(true);
  });
});
