export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'TOKEN_NOT_FOUND'
  | 'COLLECTION_NOT_INDEXED'
  | 'UNREVEALED_OR_DYNAMIC'
  | 'RATE_LIMITED'
  | 'INTERNAL';

export class ApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(code: ApiErrorCode, statusCode: number, message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }

  return new ApiError('INTERNAL', 500, 'Internal server error');
}
