import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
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
