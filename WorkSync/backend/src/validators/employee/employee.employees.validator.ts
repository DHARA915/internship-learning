import { z } from 'zod';
import { ZIP_MESSAGE, ZIP_PATTERN } from '../../utils/zipCode.js';

const opt = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => (value ? value : null));
/** A valid email's shape, checked with zod's own email validator (never a hand-rolled regex). */
const isValidEmail = (value: string) => z.email().safeParse(value).success;
const optEmail = z.string().trim().max(150).optional().nullable()
  .transform((value) => (value ? value.toLowerCase() : null))
  .refine((value) => value === null || isValidEmail(value), 'Enter a valid email address');
const optDate = z.string().optional().nullable().transform((value) => (value ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Enter a valid date');
const optId = z.union([z.number(), z.string()]).optional().nullable()
  .transform((value) => (value === '' || value === null || value === undefined ? null : Number(value)))
  .refine((value) => value === null || (Number.isInteger(value) && value > 0), 'Invalid selection');
/** Digits, spaces, parentheses, dashes and an optional leading "+" (a country code), with 7 to 15 actual digits (E.164's own range) — so a string of
 * only symbols (e.g. "+----") is refused even though every character is on the allowed list. */
const PHONE_PATTERN = /^\+?[\d\s()-]+$/;
const isValidPhone = (value: string) => {
  const digitCount = (value.match(/\d/g) ?? []).length;
  return PHONE_PATTERN.test(value) && digitCount >= 7 && digitCount <= 15;
};
const phone = (max = 30) => opt(max).refine((value) => value === null || isValidPhone(value), 'Enter a valid phone number');

const REQUIRED = 'This field is required';
/** Required text (trimmed, max length). */
const req = (max: number) => z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(max);
const reqPhone = req(30).refine((value) => isValidPhone(value), 'Enter a valid phone number');
const reqCount = z.union([z.number(), z.string()], { error: REQUIRED })
  .transform((value) => (value === '' ? Number.NaN : Number(value)))
  .refine((value) => Number.isInteger(value) && value >= 0 && value <= 100, 'Enter a number between 0 and 100');

/** Step 1 — Personal Information: every field is required (State only when the country has states; Badge ID is auto-generated if empty). */
export const personalSchema = z.object({
  /** Optional: generated (EMP0001, EMP0002 …) when left empty. */
  badge_id: opt(30),
  first_name: z.string({ error: 'First name is required' }).trim().min(1, 'First name is required').max(100),
  last_name: req(100),
  email: req(150).transform((value) => value.toLowerCase()).refine((value) => isValidEmail(value), 'Enter a valid email address'),
  phone: reqPhone,
  gender: z.enum(['Male', 'Female', 'Other'], { error: REQUIRED }),
  address: req(500),
  country: req(100),
  state: opt(100),
  city: req(100),
  zip: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).regex(ZIP_PATTERN, ZIP_MESSAGE),
  dob: z.string({ error: REQUIRED }).regex(/^\d{4}-\d{2}-\d{2}$/, REQUIRED)
    .refine((value) => value <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
  qualification: req(150),
  experience: reqCount,
  marital_status: z.enum(['Single', 'Married', 'Divorced'], { error: REQUIRED }),
  children: reqCount,
  emergency_contact: reqPhone,
  emergency_contact_name: req(150),
  emergency_contact_relation: req(50),
});

/** Step 2 — Work Information */
export const workSchema = z.object({
  department_id: optId,
  job_position_id: optId,
  job_role_id: optId,
  work_type_id: optId,
  employee_type_id: optId,
  shift_id: optId,
  company_id: optId,
  reporting_manager_id: optId,
  location: opt(150),
  email: optEmail,
  mobile: phone(),
  date_joining: optDate,
  contract_end_date: optDate,
  tag_ids: z.array(z.union([z.number(), z.string()]).transform(Number)).optional().default([]),
}).refine((item) => !item.date_joining || !item.contract_end_date || item.contract_end_date >= item.date_joining, {
  message: 'Contract end date cannot be before joining date', path: ['contract_end_date'],
});

/** Step 3 — Bank Information (optional as a whole; if any field is filled, required ones must be). */
export const bankSchema = z.object({
  bank_name: opt(150),
  account_number: opt(50),
  branch: opt(150),
  bank_code_1: opt(50),
  bank_code_2: opt(50),
  address: opt(500),
  country: opt(100),
  state: opt(100),
  city: opt(100),
}).superRefine((second, ctx) => {
  const any = Object.values(second).some(Boolean);
  if (!any) return;
  for (const key of ['bank_name', 'account_number', 'branch', 'bank_code_1', 'address'] as const) {
    if (!second[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'This field is required' });
  }
});

export const employeeSchema = z.object({
  personal: personalSchema,
  work: workSchema.optional().default({ tag_ids: [] } as never),
  bank: bankSchema.optional().nullable(),
});
export type EmployeeInput = z.infer<typeof employeeSchema>;

const boolParam = z.enum(['true', 'false']).transform((value) => value === 'true');
const idParam = z.coerce.number().int().positive();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20),
  sort: z.enum(['full_name', 'email', 'badge_id', 'job_position', 'department', 'shift', 'work_type', 'employee_type',
    'job_role', 'reporting_manager', 'company', 'date_joining', 'phone']).default('badge_id'),
  order: z.enum(['asc', 'desc']).default('asc'),
  search: z.string().trim().max(100).optional(),
  department_id: idParam.optional(),
  job_position_id: idParam.optional(),
  job_role_id: idParam.optional(),
  work_type_id: idParam.optional(),
  employee_type_id: idParam.optional(),
  shift_id: idParam.optional(),
  company_id: idParam.optional(),
  reporting_manager_id: idParam.optional(),
  tag_id: idParam.optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  is_active: boolParam.optional(),
  email: z.string().trim().max(150).optional(),
  joined_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  joined_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const idsBodySchema = z.object({ ids: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one employee').max(1000) });
export const archiveBodySchema = idsBodySchema.extend({ is_active: z.boolean() });
