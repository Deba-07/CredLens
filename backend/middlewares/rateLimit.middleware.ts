import rateLimit from 'express-rate-limit';

import { env } from '../src/config/env';
import { ApiResponse } from '../utils/ApiResponse';

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (request) => request.path.startsWith('/health'),
  handler: (request, response) => {
    response.status(429).json(
      ApiResponse.error({
        message: 'Too many requests. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
        meta: {
          requestId: String(request.id),
        },
      }),
    );
  },
});
