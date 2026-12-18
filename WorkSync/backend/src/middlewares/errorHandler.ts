import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';
import { HTTP_STATUS } from '../constants/http.js';

/** Unique constraint → [form field path, label] for 409 messages. */
const UNIQUE_FIELDS: Record<string, [string, string]> = {
  employees_badge_id_unique: ['personal.badge_id', 'Badge ID'],
  employees_email_unique: ['personal.email', 'Email'],
  employee_contracts_one_active: ['contract_status', 'An active contract for this employee'],
  users_username_lower_unique: ['username', 'Username'],
  users_username_unique: ['username', 'Username'],
  users_email_lower_unique: ['email', 'Email'],
  users_employee_id_unique: ['employee_id', 'A login for this employee'],
  roles_name_lower_unique: ['name', 'Role name'],
  companies_name_lower_unique: ['name', 'Company'],
  companies_one_hq: ['is_hq', 'A headquarters company'],
  departments_name_lower_unique: ['name', 'Department'],
  job_positions_name_lower_unique: ['name', 'This job position in the department'],
  job_roles_name_lower_unique: ['name', 'This job role for the job position'],
  policies_title_lower_unique: ['title', 'A policy with this title'],
  faq_categories_title_lower_unique: ['title', 'An FAQ category with this title'],
  faqs_question_lower_unique: ['question', 'This question in the category'],
  faq_tags_name_lower_unique: ['name', 'Tag'],
  shifts_name_unique: ['name', 'Shift'],
  shifts_name_lower_unique: ['name', 'Shift'],
  work_types_name_unique: ['name', 'Work type'],
  work_types_name_lower_unique: ['name', 'Work type'],
  employee_types_name_unique: ['name', 'Employee type'],
  employee_types_name_lower_unique: ['name', 'Employee type'],
  employee_tags_name_unique: ['name', 'Tag'],
  employee_tags_name_lower_unique: ['name', 'Tag'],
  rotating_shifts_name_lower_unique: ['name', 'Rotating shift'],
  rotating_work_types_name_lower_unique: ['name', 'Rotating work type'],
  disciplinary_action_types_name_lower_unique: ['name', 'Disciplinary action type'],
  employee_additional_fields_name_lower_unique: ['name', 'Field'],
  shift_schedules_shift_day_unique: ['day', 'A schedule for this shift and day'],
  // Two assignments created at the same moment for one employee: the second is refused, under the Employees field.
  rotating_shift_assigns_one_active: ['employee_ids', 'An active Rotating Shift Assign for this employee'],
  rotating_work_type_assigns_one_active: ['employee_ids', 'An active Rotating Work Type Assign for this employee'],
  candidates_recruitment_id_email_unique: ['email', 'A candidate with this email, for this recruitment,'],
  candidate_skill_zones_candidate_id_skill_zone_id_unique: ['skill_zone_id', 'This candidate in this skill zone'],
};

/** Table → what a person calls its rows, for "is already in use by ..." messages. */
const TABLE_LABEL: Record<string, string> = {
  employees: 'employees', employee_work_info: 'employees', employee_contracts: 'contracts', payslips: 'payslips', employee_work_info_tags: 'employees', departments: 'departments', job_positions: 'job positions',
  job_roles: 'job roles', companies: 'companies', shifts: 'shifts', shift_schedules: 'shift schedules', shift_requests: 'shift requests', work_types: 'work types',
  work_type_requests: 'work type requests', rotating_shifts: 'rotating shifts', rotating_shift_steps: 'rotating shifts', rotating_shift_assigns: 'rotating shift assignments',
  rotating_work_types: 'rotating work types', rotating_work_type_steps: 'rotating work types', rotating_work_type_assigns: 'rotating work type assignments',
  disciplinary_actions: 'disciplinary actions', leave_types: 'leave types', leave_balances: 'employee leave balances', leave_requests: 'leave requests',
  roles: 'roles', user_roles: 'logins', attendances: 'attendance records', policies: 'policies',
  assets: 'assets', asset_items: 'asset items', asset_categories: 'asset categories', asset_batches: 'asset batches',
  recruitment_sources: 'recruitment sources', rejection_reasons: 'rejection reasons', skill_zones: 'skill zones', stage_templates: 'stage templates', open_jobs: 'open jobs',
  recruitments: 'recruitments', recruitment_managers: 'recruitment managers', recruitment_stages: 'recruitment stages', stage_managers: 'stage managers',
  asset_requests: 'asset requests', asset_allocations: 'asset hand-overs', asset_returns: 'asset returns',
  candidates: 'candidates', candidate_stage_history: 'candidate stage history', candidate_notes: 'candidate notes', candidate_skill_zones: 'skill zone candidates',
  interviews: 'interviews', interview_panelists: 'interview panels',
};
const labelOf = (table: string) => TABLE_LABEL[table] ?? table.replace(/_/g, ' ');

/** "update or delete on table "leave_types" violates foreign key constraint ... on table "leave_balances"" → who is deleted and what still uses it. */
function inUseMessage(err: { message?: string; table?: string }): string {
  const parent = /on table "([^"]+)"/.exec(err.message ?? '')?.[1];
  const child = err.table ?? /on table "[^"]+" violates[^"]*"[^"]*" on table "([^"]+)"/.exec(err.message ?? '')?.[1];
  if (!parent || !child) return 'This record is already in use, so it can\'t be deleted. Remove or change where it is used first.';
  return `This record is already in use by ${labelOf(child)}, so it can't be deleted. Remove or change them first.`;
}

/** Single place that turns thrown errors into JSON responses: { message, errors? }. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message, errors: err.errors, ...(err.code ? { code: err.code } : {}) });
  }
  if (err instanceof ZodError) {
    const errors = Object.fromEntries(err.issues.map((issue) => [issue.path.join('.'), issue.message]));
    return res.status(HTTP_STATUS.UNPROCESSABLE).json({ message: 'Please correct the highlighted fields', errors });
  }
  // PostgreSQL constraint errors → friendly responses
  const postgresError = err as { code?: string; constraint?: string };
  if (postgresError.code === '23505') {
    const field = UNIQUE_FIELDS[postgresError.constraint ?? ''];
    const message = field ? `${field[1]} already exists` : 'This record already exists';
    return res.status(HTTP_STATUS.CONFLICT).json({ message, errors: field ? { [field[0]]: message } : {} });
  }
  // Deleting a row something else still points to (23503, or 23001 for a RESTRICT rule): say what uses it.
  if ((postgresError.code === '23503' || postgresError.code === '23001') && /update or delete/.test((err as Error).message ?? '')) {
    return res.status(HTTP_STATUS.CONFLICT).json({ message: inUseMessage(err as { message?: string; table?: string }) });
  }
  if (postgresError.code === '23503') {
    return res.status(HTTP_STATUS.UNPROCESSABLE).json({ message: 'A selected value no longer exists' });
  }
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({ message: 'Invalid JSON body' });
  }
  logger.error({ err }, 'Unhandled error');
  return res.status(HTTP_STATUS.INTERNAL).json({ message: 'Something went wrong. Please try again.' });
}
