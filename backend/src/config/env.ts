import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromString = (defaultValue: boolean) =>
  z.preprocess(
    (value) => {
      if (value === undefined) {
        return defaultValue ? 'true' : 'false';
      }

      return String(value).trim().toLowerCase();
    },
    z.enum(['true', 'false']).transform((value) => value === 'true'),
  );

const trustProxySchema = z.preprocess((value) => {
  if (value === undefined) {
    return '1';
  }

  return String(value).trim();
}, z.string()).transform((value) => {
  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  const numericValue = Number(value);

  return Number.isNaN(numericValue) ? value : numericValue;
});

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().trim().min(1).default('CredLens Backend'),
  HOST: z.string().trim().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().trim().min(1).default('/api/v1'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGIN: z.string().trim().min(1).default('*'),
  CORS_CREDENTIALS: booleanFromString(false),
  REQUEST_BODY_LIMIT: z.string().trim().min(1).default('1mb'),
  TRUST_PROXY: trustProxySchema,
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().trim().optional(),
  MONGO_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  REDIS_URL: z.string().trim().min(1, 'REDIS_URL is required'),
  REDIS_CONNECT_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  REDIS_MAX_RETRIES_PER_REQUEST: z.coerce.number().int().nonnegative().default(3),
  QUEUE_PREFIX: z.string().trim().min(1).default('credlens'),
  BULLMQ_DEFAULT_JOB_ATTEMPTS: z.coerce.number().int().positive().default(3),
  BULLMQ_DEFAULT_JOB_BACKOFF_MS: z.coerce.number().int().positive().default(5000),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  HEALTHCHECK_INCLUDE_DETAILS: booleanFromString(true),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment variables');
  console.error(JSON.stringify(parsedEnv.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

export const env = parsedEnv.data;
export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

export type Environment = typeof env;
