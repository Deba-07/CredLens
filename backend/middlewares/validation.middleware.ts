import type { RequestHandler } from 'express';
import { z, type ZodIssue, type ZodTypeAny } from 'zod';

import { ApiError } from '../utils/ApiError';

type RequestSource = 'body' | 'params' | 'query';
type RequestSchemas = Partial<Record<RequestSource, ZodTypeAny>>;

const mapIssues = (source: RequestSource, issues: ZodIssue[]) => {
  return issues.map((issue) => ({
    source,
    path: issue.path.join('.'),
    code: issue.code,
    message: issue.message,
  }));
};

export const validateRequest = (schemas: RequestSchemas): RequestHandler => {
  return (req, _res, next) => {
    const validationErrors: Array<ReturnType<typeof mapIssues>[number]> = [];

    (Object.entries(schemas) as Array<[RequestSource, ZodTypeAny | undefined]>).forEach(
      ([source, schema]) => {
        if (!schema) {
          return;
        }

        const result = schema.safeParse((req as Record<RequestSource, unknown>)[source]);

        if (!result.success) {
          validationErrors.push(...mapIssues(source, result.error.issues));
          return;
        }

        (req as Record<RequestSource, unknown>)[source] = result.data;
      },
    );

    if (validationErrors.length > 0) {
      next(
        new ApiError(
          400,
          'Request validation failed',
          'VALIDATION_ERROR',
          validationErrors,
        ),
      );
      return;
    }

    next();
  };
};

export { z };
