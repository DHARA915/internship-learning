import { z } from 'zod';

const opt = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));
const optEmail = z.string().trim().max(150).optional().nullable()
  .transform((v) => (v ? v.toLowerCase() : null))
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address');
const optDate = z.string().optional().nullable().transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Enter a valid date');
const optId = z.union([z.number(), z.string()]).optional().nullable()
  .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v > 0), 'Invalid selection');
const phone = (max = 30) => opt(max).refine((v) => v === null || /^[+\d][\d\s()-]{4,}$/.test(v), 'Enter a valid phone number');

const REQUIRED = 'This field is required';
/** Required text (trimmed, max length). */
const req = (max: number) => z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(max);
const reqPhone = req(30).refine((v) => /^[+\d][\d\s()-]{4,}$/.test(v), 'Enter a valid phone number');
const reqCount = z.union([z.number(), z.string()], { error: REQUIRED })
  .transform((v) => (v === '' ? Number.NaN : Number(v)))
  .refine((v) => Number.isInteger(v) && v >= 0 && v <= 100, 'Enter a number between 0 and 100');

/** Step 1 — Personal Information: every field is required (State only when the country has states; Badge ID is auto-generated if empty). */
export const personalSchema = z.object({
  /** Optional: generated (EMP0001, EMP0002 …) when left empty. */
  badge_id: opt(30),
  first_name: z.string({ error: 'First name is required' }).trim().min(1, 'First name is required').max(100),
  last_name: req(100),
  email: req(150).transform((v) => v.toLowerCase()).refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address'),
  phone: reqPhone,
  gender: z.enum(['Male', 'Female', 'Other'], { error: REQUIRED }),
  address: req(500),
  country: req(100),
  state: opt(100),
  city: req(100),
  zip: req(20),
  dob: z.string({ error: REQUIRED }).regex(/^\d{4}-\d{2}-\d{2}$/, REQUIRED)
    .refine((v) => v <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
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
}).refine((w) => !w.date_joining || !w.contract_end_date || w.contract_end_date >= w.date_joining, {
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
}).superRefine((b, ctx) => {
  const any = Object.values(b).some(Boolean);
  if (!any) return;
  for (const k of ['bank_name', 'account_number', 'branch', 'bank_code_1', 'address'] as const) {
    if (!b[k]) ctx.addIssue({ code: 'custom', path: [k], message: 'This field is required' });
  }
});

export const employeeSchema = z.object({
  personal: personalSchema,
  work: workSchema.optional().default({ tag_ids: [] } as never),
  bank: bankSchema.optional().nullable(),
});
export type EmployeeInput = z.infer<typeof employeeSchema>;

const boolParam = z.enum(['true', 'false']).transform((v) => v === 'true');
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
