import type {
  ApiErrorResponse,
  ApiMeta,
  ApiSuccessResponse,
} from '../types/api.types';

interface SuccessParams<T> {
  message: string;
  data: T;
  meta?: ApiMeta;
}

interface ErrorParams {
  message: string;
  code: string;
  details?: unknown;
  meta?: ApiMeta;
}

export class ApiResponse {
  private static buildMeta(meta?: ApiMeta): ApiMeta {
    return {
      timestamp: new Date().toISOString(),
      ...meta,
    };
  }

  static success<T>({ message, data, meta }: SuccessParams<T>): ApiSuccessResponse<T> {
    return {
      success: true,
      message,
      data,
      meta: ApiResponse.buildMeta(meta),
    };
  }

  static error({ message, code, details, meta }: ErrorParams): ApiErrorResponse {
    return {
      success: false,
      message,
      error: {
        code,
        ...(details !== undefined ? { details } : {}),
      },
      meta: ApiResponse.buildMeta(meta),
    };
  }
}
