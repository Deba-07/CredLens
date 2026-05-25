import { randomUUID } from 'node:crypto';

import pinoHttp from 'pino-http';

import { logger } from '../lib/pino';

export const requestLogger = pinoHttp({
  logger,
  genReqId: (request, response) => {
    const incomingRequestId = request.headers['x-request-id'];
    const requestId = Array.isArray(incomingRequestId)
      ? incomingRequestId[0]
      : incomingRequestId ?? randomUUID();

    response.setHeader('x-request-id', String(requestId));

    return String(requestId);
  },
  autoLogging: {
    ignore: (request) => request.url?.startsWith('/health/live') ?? false,
  },
  customLogLevel: (_request, response, error) => {
    if (error || response.statusCode >= 500) {
      return 'error';
    }

    if (response.statusCode >= 400) {
      return 'warn';
    }

    return 'info';
  },
  customSuccessMessage: (request, response) =>
    `${request.method} ${request.url} completed with ${response.statusCode}`,
  customErrorMessage: (request, response, error) =>
    `${request.method} ${request.url} failed with ${response.statusCode}: ${error.message}`,
});
