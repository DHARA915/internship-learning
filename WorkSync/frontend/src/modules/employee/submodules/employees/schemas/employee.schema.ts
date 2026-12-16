import { z } from 'zod';
import { ZIP_MESSAGE, ZIP_PATTERN } from '@/utils/zipCode';

const text = (max: number, msg = 'Too long') => z.string().trim().max(max, msg);
/** A valid email's shape, checked with zod's own email validator (never a hand-rolled regex). */
const isValidEmail = (value: string) => z.email().safeParse(value).success;
/** Digits, spaces, parentheses, dashes and an optional leading "+" (a country code), with 7 to 15 actual digits (E.164's own range) — so a string of
 * only symbols (e.g. "+----") is refused even though every character is on the allowed list. */
const PHONE_PATTERN = /^\+?[\d\s()-]+$/;
const isValidPhone = (value: string) => {
  const digitCount = (value.match(/\d/g) ?? []).length;
  return PHONE_PATTERN.test(value) && digitCount >= 7 && digitCount <= 15;
};
const email = text(150).refine((value) => !value || isValidEmail(value), 'Enter a valid email address');
const phone = text(30).refine((value) => !value || isValidPhone(value), 'Enter a valid phone number');

const REQUIRED = 'This field is required';
const req = (max: number) => text(max).min(1, REQUIRED);
const reqEmail = req(150).refine((value) => isValidEmail(value), 'Enter a valid email address');
const reqPhone = req(30).refine((value) => isValidPhone(value), 'Enter a valid phone number');
const reqCount = z.string().trim().min(1, REQUIRED).refine((value) => /^\d+$/.test(value) && Number(value) <= 100, 'Enter a number between 0 and 100');

/**
 * All form values are strings (what inputs produce); the service converts them for the API.
 * Step 1 — every field is required. State is checked in the wizard (only when the country has states).
 */
export const personalSchema = z.object({
  badge_id: req(30),
  first_name: text(100).min(1, 'First name is required'),
  last_name: req(100),
  email: reqEmail,
  phone: reqPhone,
  gender: z.string().min(1, REQUIRED),
  address: req(500),
  country: req(100),
  state: text(100),
  city: req(100),
  zip: z.string().trim().min(1, REQUIRED).regex(ZIP_PATTERN, ZIP_MESSAGE),
  dob: z.string().min(1, REQUIRED).refine((value) => value <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
  qualification: req(150),
  experience: reqCount,
  marital_status: z.string().min(1, REQUIRED),
  children: reqCount,
  emergency_contact: reqPhone,
  emergency_contact_name: req(150),
  emergency_contact_relation: req(50),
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
}).refine((item) => !item.date_joining || !item.contract_end_date || item.contract_end_date >= item.date_joining, {
  message: 'Contract end date cannot be before joining date', path: ['contract_end_date'],
});

const BANK_REQUIRED = ['bank_name', 'account_number', 'branch', 'bank_code_1', 'address'] as const;
export const bankSchema = z.object({
  bank_name: text(150), account_number: text(50), branch: text(150), bank_code_1: text(50), bank_code_2: text(50),
  address: text(500), country: text(100), state: text(100), city: text(100),
}).superRefine((bank, ctx) => {
  if (!Object.values(bank).some(Boolean)) return; // bank details are optional as a whole
  for (const key of BANK_REQUIRED) if (!bank[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'This field is required' });
});

export const employeeFormSchema = z.object({ personal: personalSchema, work: workSchema, bank: bankSchema });
export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export const STEP_FIELDS = ['personal', 'work', 'bank'] as const;

const blank = <T extends Record<string, unknown>>(shape: T) => Object.fromEntries(Object.keys(shape).map((key) => [key, ''])) as Record<keyof T, string>;
export const emptyEmployeeForm = (): EmployeeFormValues => ({
  personal: blank(personalSchema.shape),
  work: { ...blank(workSchema.shape), tag_ids: [] },
  bank: blank(bankSchema.shape),
});
