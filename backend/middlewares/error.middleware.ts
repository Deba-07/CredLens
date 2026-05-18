import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

import { logger } from '../lib/pino';
import { isDevelopment } from '../src/config/env';
import { ApiError } from '../utils/ApiError';
import { ApiResponse } from '../utils/ApiResponse';

const formatZodIssues = (issues: ZodError['issues']) => {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    code: issue.code,
    message: issue.message,
  }));
};

const normalizeError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ApiError(
      400,
      'Validation failed',
      'VALIDATION_ERROR',
      formatZodIssues(error.issues),
    );
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((mongooseError) => ({
      path: mongooseError.path,
      message: mongooseError.message,
      kind: mongooseError.kind,
    }));

    return new ApiError(
      400,
      'Database validation failed',
      'DATABASE_VALIDATION_ERROR',
      details,
    );
  }

  if (error instanceof mongoose.Error.CastError) {
    return new ApiError(
      400,
      `Invalid value provided for "${error.path}"`,
      'INVALID_FIELD_VALUE',
      {
        path: error.path,
        value: error.value,
      },
    );
  }

  const maybeMongoError = error as {
    code?: number;
    keyValue?: Record<string, unknown>;
    message?: string;
    name?: string;
  };

  if (maybeMongoError.code === 11000) {
    return new ApiError(
      409,
      'A resource with the same unique value already exists',
      'DUPLICATE_RESOURCE',
      maybeMongoError.keyValue,
    );
  }

  const maybeJsonError = error as SyntaxError & { body?: unknown };

  if (maybeJsonError instanceof SyntaxError && maybeJsonError.body !== undefined) {
    return new ApiError(400, 'Malformed JSON payload', 'INVALID_JSON');
  }

  const maybeHttpError = error as {
    status?: number;
    statusCode?: number;
    message?: string;
    code?: string;
    details?: unknown;
  };

  if (
    typeof maybeHttpError.status === 'number' ||
    typeof maybeHttpError.statusCode === 'number'
  ) {
    return new ApiError(
      maybeHttpError.statusCode ?? maybeHttpError.status ?? 500,
      maybeHttpError.message ?? 'Request failed',
      maybeHttpError.code ?? 'REQUEST_ERROR',
      maybeHttpError.details,
    );
  }

  return new ApiError(
    500,
    'Internal server error',
    'INTERNAL_SERVER_ERROR',
    isDevelopment ? error : undefined,
    false,
  );
};

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  next(
    new ApiError(
      404,
      `Route not found: ${request.method} ${request.originalUrl}`,
      'ROUTE_NOT_FOUND',
    ),
  );
};

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  const normalizedError = normalizeError(error);
  const activeLogger = request.log ?? logger;
  const logPayload = {
    err: error instanceof Error ? error : new Error(String(error)),
    requestId: request.id,
    method: request.method,
    path: request.originalUrl,
    statusCode: normalizedError.statusCode,
  };

  if (normalizedError.statusCode >= 500) {
    activeLogger.error(logPayload, normalizedError.message);
  } else {
    activeLogger.warn(logPayload, normalizedError.message);
  }

  response.status(normalizedError.statusCode).json(
    ApiResponse.error({
      message: normalizedError.message,
      code: normalizedError.code,
      details:
        normalizedError.details ??
        (isDevelopment ? { stack: normalizedError.stack } : undefined),
      meta: {
        requestId: String(request.id),
      },
    }),
  );
};
