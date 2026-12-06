export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_REQUIRED'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_LOCKED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_TRANSITION'
  | 'BUSINESS_RULE_VIOLATION'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, statusCode: number, details?: unknown, cause?: unknown) {
    super(message, { cause });
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    if (details !== undefined) this.details = details;
  }
}

export const notFound = (resource: string): AppError => new AppError('NOT_FOUND', `${resource} not found`, 404);
export const conflict = (message: string): AppError => new AppError('CONFLICT', message, 409);
export const forbidden = (message = 'You do not have permission to perform this operation'): AppError => new AppError('FORBIDDEN', message, 403);
