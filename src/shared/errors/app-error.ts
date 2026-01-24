import { BaseError } from './base-error';
import { ErrorCode } from './error-codes';

export interface FieldError {
  field: string;
  message: string;
}

/**
 * Application error with support for field-level validation errors
 */
export class AppError extends BaseError {
  public readonly fields?: FieldError[];

  constructor(
    message: string,
    code: ErrorCode,
    statusCode: number,
    fields?: FieldError[],
    isOperational = true
  ) {
    super(message, code, statusCode, isOperational);
    this.fields = fields;
  }

  /**
   * Create a validation error with field-level errors
   */
  static validationError(message: string, fields?: FieldError[]): AppError {
    return new AppError(message, ErrorCode.VALIDATION_ERROR, 400, fields);
  }

  /**
   * Create an authentication error
   */
  static authenticationError(message = 'Authentication required'): AppError {
    return new AppError(message, ErrorCode.AUTH_REQUIRED, 401);
  }

  /**
   * Create an authorization error
   */
  static authorizationError(message = 'Access forbidden'): AppError {
    return new AppError(message, ErrorCode.FORBIDDEN, 403);
  }

  /**
   * Create a not found error
   */
  static notFoundError(message = 'Resource not found'): AppError {
    return new AppError(message, ErrorCode.NOT_FOUND, 404);
  }

  /**
   * Create a conflict error
   */
  static conflictError(message: string): AppError {
    return new AppError(message, ErrorCode.CONFLICT, 409);
  }

  /**
   * Create an internal server error
   */
  static internalError(message = 'Internal server error'): AppError {
    return new AppError(message, ErrorCode.INTERNAL_ERROR, 500, undefined, false);
  }
}
