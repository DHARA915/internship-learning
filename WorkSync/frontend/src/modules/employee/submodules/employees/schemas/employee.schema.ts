import { z } from 'zod';

const text = (max: number, msg = 'Too long') => z.string().trim().max(max, msg);
const email = text(150).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address');
const phone = text(30).refine((v) => !v || /^[+\d][\d\s()-]{4,}$/.test(v), 'Enter a valid phone number');
const smallInt = z.string().refine((v) => !v || (/^\d+$/.test(v) && Number(v) <= 100), 'Enter a number between 0 and 100');

/** All form values are strings (what inputs produce); the service converts them for the API. */
export const personalSchema = z.object({
  badge_id: text(30),
  first_name: text(100).min(1, 'First name is required'),
  last_name: text(100),
  email,
  phone,
  gender: z.string(),
  address: text(500),
  country: text(100),
  state: text(100),
  city: text(100),
  zip: text(20),
  dob: z.string().refine((v) => !v || v <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
  qualification: text(150),
  experience: smallInt,
  marital_status: z.string(),
  children: smallInt,
  emergency_contact: phone,
  emergency_contact_name: text(150),
  emergency_contact_relation: text(50),
});

export const workSchema = z.object({
  department_id: z.string(),
  job_position_id: z.string(),
  job_role_id: z.string(),
  work_type_id: z.string(),
  employee_type_id: z.string(),
  shift_id: z.string(),
  company_id: z.string(),
  reporting_manager_id: z.string(),
  location: text(150),
  email,
  mobile: phone,
  date_joining: z.string(),
  contract_end_date: z.string(),
  tag_ids: z.array(z.string()),
}).refine((w) => !w.date_joining || !w.contract_end_date || w.contract_end_date >= w.date_joining, {
  message: 'Contract end date cannot be before joining date', path: ['contract_end_date'],
});

const BANK_REQUIRED = ['bank_name', 'account_number', 'branch', 'bank_code_1', 'address'] as const;
export const bankSchema = z.object({
  bank_name: text(150), account_number: text(50), branch: text(150), bank_code_1: text(50), bank_code_2: text(50),
  address: text(500), country: text(100), state: text(100), city: text(100),
}).superRefine((b, ctx) => {
  if (!Object.values(b).some(Boolean)) return; // bank details are optional as a whole
  for (const k of BANK_REQUIRED) if (!b[k]) ctx.addIssue({ code: 'custom', path: [k], message: 'This field is required' });
});

export const employeeFormSchema = z.object({ personal: personalSchema, work: workSchema, bank: bankSchema });
export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export const STEP_FIELDS = ['personal', 'work', 'bank'] as const;

const blank = <T extends Record<string, unknown>>(shape: T) => Object.fromEntries(Object.keys(shape).map((k) => [k, ''])) as Record<keyof T, string>;
export const emptyEmployeeForm = (): EmployeeFormValues => ({
  personal: blank(personalSchema.shape),
  work: { ...blank(workSchema.shape), tag_ids: [] },
  bank: blank(bankSchema.shape),
});
