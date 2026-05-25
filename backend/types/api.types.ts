export interface ApiMeta {
  requestId?: string;
  timestamp?: string;
  [key: string]: unknown;
}

export interface ApiErrorPayload {
  code: string;
  details?: unknown;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: ApiErrorPayload;
  meta?: ApiMeta;
}

export type ApiResponseBody<T> = ApiSuccessResponse<T> | ApiErrorResponse;
