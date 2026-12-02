import { AppError } from '../../src/utils/AppError.js';

describe('AppError', () => {
  it('carries status and field errors', () => {
    const e = AppError.conflict('Email already exists', { email: 'Taken' });
    expect(e.statusCode).toBe(409);
    expect(e.errors).toEqual({ email: 'Taken' });
  });
});
