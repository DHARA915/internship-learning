/** Operational error with an HTTP status; thrown by services, rendered by errorHandler. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly errors: Record<string, string> = {},
    /** Machine-readable reason the client can act on, e.g. PASSWORD_CHANGE_REQUIRED. */
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string, errors?: Record<string, string>) { return new AppError(400, message, errors); }
  static unauthorized(message = 'Please sign in to continue') { return new AppError(401, message); }
  static forbidden(message = "You don't have permission to do this", code?: string) { return new AppError(403, message, {}, code); }
  static notFound(message = 'Resource not found') { return new AppError(404, message); }
  static conflict(message: string, errors?: Record<string, string>) { return new AppError(409, message, errors); }
  static unprocessable(message: string, errors?: Record<string, string>) { return new AppError(422, message, errors); }
}
