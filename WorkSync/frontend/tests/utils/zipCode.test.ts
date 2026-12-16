import { describe, expect, it } from 'vitest';
import { digitsOnly, ZIP_PATTERN } from '@/utils/zipCode';

describe('zip code rule', () => {
  it('accepts 4 to 10 digits only', () => {
    for (const zip of ['5600', '560001', '73001', '1234567890']) expect(ZIP_PATTERN.test(zip)).toBe(true);
    for (const zip of ['', '123', '12345678901', '56A001', '560 001', '560-001', '5600.1', ' 560001']) expect(ZIP_PATTERN.test(zip)).toBe(false);
  });

  it('digitsOnly drops everything that is not a digit', () => {
    expect(digitsOnly('56a0-00 1b')).toBe('560001');
    expect(digitsOnly('abc')).toBe('');
  });
});
