import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

/** The per-field messages of a failed save (a 422 `errors` object); nothing for any other error. */
export function serverFieldErrors(error: unknown): Record<string, string> {
  return error instanceof Error && 'errors' in error ? ((error as { errors: Record<string, string> }).errors ?? {}) : {};
}

/**
 * Puts the server's field errors under the matching fields of a react-hook-form form (they clear on the next submit) and returns how many it set.
 * The caller still shows the error's message in a toast, as every save does.
 */
export function setServerErrors<Values extends FieldValues>(error: unknown, setError: UseFormSetError<Values>): number {
  const messages = Object.entries(serverFieldErrors(error));
  messages.forEach(([name, message]) => setError(name as FieldPath<Values>, { type: 'server', message }));
  return messages.length;
}
