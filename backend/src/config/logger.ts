import pino, { type LoggerOptions } from 'pino';

import { env, isDevelopment } from './env';

export const loggerOptions: LoggerOptions = {
  level: env.LOG_LEVEL,
  base: {
    service: env.APP_NAME,
    environment: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'authorization',
      'cookie',
      'password',
      'token',
      '*.password',
      '*.token',
      '*.secret',
    ],
    censor: '[Redacted]',
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
  ...(isDevelopment
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            ignore: 'pid,hostname',
            translateTime: 'SYS:standard',
          },
        },
      }
    : {}),
};
