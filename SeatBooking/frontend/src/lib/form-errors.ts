import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ZodError } from 'zod';
import { ApiError } from '@/api/client';

interface FieldIssue { field: string; message: string }

const isIssueList = (d: unknown): d is FieldIssue[] =>
  Array.isArray(d) && d.every((i) => i && typeof i.field === 'string' && typeof i.message === 'string');

/**
 * Puts backend validation errors (400 `details: [{ field, message }]`) on the matching form fields.
 * Returns the message to show above the form when nothing could be attached to a field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | undefined {
  const message = error instanceof Error ? error.message : 'Something went wrong';
  if (!(error instanceof ApiError) || !isIssueList(error.details)) return message;

  let attached = false;
  for (const issue of error.details) {
    const field = fields.find((f) => f === issue.field);
    if (field) {
      setError(field, { type: 'server', message: issue.message }, { shouldFocus: !attached });
      attached = true;
    }
  }
  return attached ? undefined : message;
}

/** zod issues -> { fieldName: firstMessage }, for forms that are not driven by react-hook-form (e.g. FormDialog). */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '');
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

/** Backend 400 `details: [{ field, message }]` -> { fieldName: message }. Undefined when the error has none. */
export function serverFieldErrors(error: unknown): Record<string, string> | undefined {
  if (!(error instanceof ApiError) || !isIssueList(error.details)) return undefined;
  return Object.fromEntries(error.details.map((i) => [i.field, i.message]));
}
