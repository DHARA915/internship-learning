import { z } from 'zod';

/** Field rules the leave validators share. */
export const id = z.coerce.number().int().positive();
export const optionalId = id.optional().catch(undefined);

const isRealDate = (value: string) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
export const isoDate = (label: string) => z.string({ error: `${label} is required` }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date').refine(isRealDate, 'Enter a valid date');

/** Whole or half days from 0 to 366. */
export const halfDays = (label: string) => z.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).max(366, `${label} cannot be more than 366`)
  .refine((value) => Number.isInteger(value * 2), 'Use whole or half days (for example 1 or 1.5)');
