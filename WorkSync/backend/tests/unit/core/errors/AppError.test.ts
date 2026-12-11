import { AppError } from '../../../../src/utils/AppError.js';

describe('AppError', () => {
  it('carries status and field errors', () => {
    const appError = AppError.conflict('Email already exists', { email: 'Taken' });
    expect(appError.statusCode).toBe(409);
    expect(appError.errors).toEqual({ email: 'Taken' });
  });
});
