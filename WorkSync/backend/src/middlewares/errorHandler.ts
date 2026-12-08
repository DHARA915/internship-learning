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
};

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
  if (postgresError.code === '23503' && /update or delete/.test((err as Error).message ?? '')) {
    return res.status(HTTP_STATUS.CONFLICT).json({ message: 'This record is still in use, so it can\'t be deleted' });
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
