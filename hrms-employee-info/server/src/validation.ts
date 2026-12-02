import { PICKLISTS } from './picklists.js';

export const EMPLOYEE_COLUMNS = [
  'employee_id', 'first_name', 'last_name', 'nick_name', 'email',
  'department_id', 'location_id', 'designation_id', 'role', 'employment_type',
  'employee_status', 'source_of_hire', 'date_of_joining', 'reporting_manager_id',
  'date_of_birth', 'gender', 'marital_status', 'about_me', 'expertise',
  'uan', 'pan', 'aadhaar',
  'work_phone', 'extension', 'seating_location', 'tags', 'personal_mobile',
  'personal_email', 'present_address', 'permanent_address', 'date_of_exit',
] as const;

export type EmployeeColumn = (typeof EMPLOYEE_COLUMNS)[number];
export type EmployeeData = Record<EmployeeColumn, string | number | null>;
export type Errors = Record<string, string>;

export interface WorkExperienceRow {
  company_name: string | null; job_title: string | null; from_date: string | null; to_date: string | null;
  job_description: string | null; relevant: boolean;
}
export interface EducationRow {
  institute_name: string | null; degree: string | null; specialization: string | null; date_of_completion: string | null;
}
export interface DependentRow { name: string | null; relationship: string | null; date_of_birth: string | null }

export interface ChildRows {
  work_experience: WorkExperienceRow[];
  education: EducationRow[];
  dependents: DependentRow[];
}

const INT_FIELDS = new Set<string>(['department_id', 'location_id', 'designation_id', 'reporting_manager_id']);
const DATE_FIELDS = new Set<string>(['date_of_joining', 'date_of_birth', 'date_of_exit']);
const PICK_FIELDS = ['role', 'employment_type', 'employee_status', 'source_of_hire', 'gender', 'marital_status'] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_RE = /^[+]?[\d\s()-]{6,20}$/;

const validDate = (s: unknown): boolean => typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(Date.parse(s));

function clean(v: unknown): string | number | boolean | null {
  if (v === undefined || v === null) return null;
  if (typeof v === 'string') {
    const t = v.trim();
    return t === '' ? null : t;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  return String(v);
}

/** Normalises and validates an employee payload. */
export function validateEmployee(body: Record<string, unknown>, selfId: number | null = null) {
  const errors: Errors = {};
  const data = {} as EmployeeData;
  for (const col of EMPLOYEE_COLUMNS) {
    let v = clean(body[col]);
    if (typeof v === 'boolean') v = String(v);
    if (v !== null && INT_FIELDS.has(col)) {
      const n = Number(v);
      if (!Number.isInteger(n)) { errors[col] = 'Invalid selection'; continue; }
      v = n;
    }
    if (v !== null && DATE_FIELDS.has(col) && !validDate(v)) { errors[col] = 'Enter a valid date'; continue; }
    data[col] = v as string | number | null;
  }
  const str = (k: EmployeeColumn) => (typeof data[k] === 'string' ? (data[k] as string) : null);

  for (const req of ['employee_id', 'first_name', 'last_name', 'email'] as const) {
    if (!data[req]) errors[req] = 'This field is required';
  }
  if (!data.employee_status) data.employee_status = 'Active';

  const email = str('email');
  if (email && !EMAIL_RE.test(email)) errors.email = 'Enter a valid email address';
  if (email) data.email = email.toLowerCase();
  const pemail = str('personal_email');
  if (pemail && !EMAIL_RE.test(pemail)) errors.personal_email = 'Enter a valid email address';
  const empId = data.employee_id === null ? null : String(data.employee_id);
  if (empId !== null) data.employee_id = empId;
  if (empId && !/^[A-Za-z0-9_-]{1,30}$/.test(empId)) errors.employee_id = 'Use letters, numbers, - or _ only (max 30)';

  for (const f of PICK_FIELDS) {
    const v = data[f];
    if (v !== null && !(PICKLISTS[f] as readonly string[]).includes(String(v))) errors[f] = 'Invalid option';
  }

  const pan = str('pan');
  if (pan) {
    data.pan = pan.toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(data.pan as string)) errors.pan = 'PAN must look like ABCDE1234F';
  }
  const aadhaar = data.aadhaar === null ? null : String(data.aadhaar);
  if (aadhaar) {
    data.aadhaar = aadhaar.replace(/\s/g, '');
    if (!/^\d{12}$/.test(data.aadhaar)) errors.aadhaar = 'Aadhaar must be 12 digits';
  }
  if (data.uan !== null) { data.uan = String(data.uan); if (!/^\d{12}$/.test(data.uan)) errors.uan = 'UAN must be 12 digits'; }
  for (const f of ['work_phone', 'personal_mobile'] as const) {
    if (data[f] !== null) { data[f] = String(data[f]); if (!PHONE_RE.test(data[f] as string)) errors[f] = 'Enter a valid phone number'; }
  }
  if (data.extension !== null) { data.extension = String(data.extension); if (!/^\d{1,10}$/.test(data.extension)) errors.extension = 'Digits only'; }

  const today = new Date().toISOString().slice(0, 10);
  const dob = str('date_of_birth');
  const doj = str('date_of_joining');
  const doe = str('date_of_exit');
  if (dob && dob > today) errors.date_of_birth = 'Date of birth cannot be in the future';
  if (doe && doj && doe < doj) errors.date_of_exit = 'Date of exit cannot be before date of joining';
  if (selfId && data.reporting_manager_id === Number(selfId)) {
    errors.reporting_manager_id = 'An employee cannot report to themselves';
  }

  const rows: ChildRows = {
    work_experience: cleanRows<WorkExperienceRow>(body.work_experience,
      ['company_name', 'job_title', 'from_date', 'to_date', 'job_description', 'relevant'], errors, 'work_experience'),
    education: cleanRows<EducationRow>(body.education,
      ['institute_name', 'degree', 'specialization', 'date_of_completion'], errors, 'education'),
    dependents: cleanRows<DependentRow>(body.dependents, ['name', 'relationship', 'date_of_birth'], errors, 'dependents'),
  };

  return { data, rows, errors };
}

function cleanRows<T>(input: unknown, cols: string[], errors: Errors, section: string): T[] {
  if (!Array.isArray(input)) return [];
  const out: T[] = [];
  input.forEach((row: Record<string, unknown> | null, i) => {
    const r: Record<string, string | boolean | null> = {};
    let hasValue = false;
    for (const c of cols) {
      if (c === 'relevant') { r[c] = Boolean(row?.[c]); continue; }
      const raw = clean(row?.[c]);
      const v = raw === null ? null : String(raw);
      if (v !== null) hasValue = true;
      if (v !== null && /date/.test(c) && !validDate(v)) errors[`${section}.${i}.${c}`] = 'Enter a valid date';
      r[c] = v;
    }
    if (r.from_date && r.to_date && (r.to_date as string) < (r.from_date as string)) {
      errors[`${section}.${i}.to_date`] = 'To date is before From date';
    }
    if (r.relationship && !(PICKLISTS.relationship as readonly string[]).includes(r.relationship as string)) {
      errors[`${section}.${i}.relationship`] = 'Invalid option';
    }
    if (hasValue) out.push(r as T);
  });
  return out;
}
