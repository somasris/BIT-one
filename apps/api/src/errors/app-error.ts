import { ERROR_CODES, type ErrorCode } from '@bitone/types';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode | string;
  public readonly details?: unknown;

  constructor(
    message: string,
    options: {
      statusCode: number;
      code: ErrorCode | string;
      details?: unknown;
    },
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Invalid request', details?: unknown) {
    super(message, {
      statusCode: 400,
      code: ERROR_CODES.BAD_REQUEST,
      details,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', details?: unknown) {
    super(message, {
      statusCode: 401,
      code: ERROR_CODES.UNAUTHORIZED,
      details,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied', details?: unknown) {
    super(message, {
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      details,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: unknown) {
    super(message, {
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      details,
    });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict', details?: unknown) {
    super(message, {
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      details,
    });
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please try again later', details?: unknown) {
    super(message, {
      statusCode: 429,
      code: ERROR_CODES.RATE_LIMITED,
      details,
    });
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service unavailable', details?: unknown) {
    super(message, {
      statusCode: 503,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
      details,
    });
  }
}

export class InternalServerError extends AppError {
  constructor(message = 'An unexpected error occurred', details?: unknown) {
    super(message, {
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      details,
    });
  }
}
