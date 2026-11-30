/** An error we expect and want to show to the client (4xx). Anything else becomes a 500. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string = 'ERROR',
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string, details?: unknown) { return new AppError(400, message, 'BAD_REQUEST', details); }
  static unauthorized(message = 'Authentication required') { return new AppError(401, message, 'UNAUTHORIZED'); }
  static forbidden(message = 'You do not have permission to do this') { return new AppError(403, message, 'FORBIDDEN'); }
  static notFound(message = 'Resource not found') { return new AppError(404, message, 'NOT_FOUND'); }
  static conflict(message: string) { return new AppError(409, message, 'CONFLICT'); }
}

export default AppError;
