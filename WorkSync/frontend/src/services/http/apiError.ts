import type { ApiErrorBody } from '@/types/api.types';

/** Normalised API error: HTTP status, message and per-field validation errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static fromBody(status: number, body: Partial<ApiErrorBody> | undefined): ApiError {
    return new ApiError(body?.message ?? `Request failed (${status})`, status, body?.errors ?? {});
  }
}
