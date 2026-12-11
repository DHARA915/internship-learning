import { describe, expect, it } from 'vitest';

const TESTS_BESIDE_CODE = import.meta.glob('../../src/**/*.test.{ts,tsx}', { eager: false });
const BACKEND_TESTS_BESIDE_CODE = import.meta.glob('../../../backend/src/**/*.test.ts', { eager: false });

describe('tests live in the tests folder', () => {
  it('no frontend test sits beside the code in src (put it in tests/, same path as the code)', () => {
    expect(Object.keys(TESTS_BESIDE_CODE)).toEqual([]);
  });

  it('no backend test sits beside the code in backend/src (put it in backend/tests/<kind>/<module>/<submodule>)', () => {
    expect(Object.keys(BACKEND_TESTS_BESIDE_CODE)).toEqual([]);
  });
});
