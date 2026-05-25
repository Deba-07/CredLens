import compression from 'compression';
import cors, { type CorsOptions } from 'cors';
import express from 'express';
import helmet from 'helmet';
import hpp from 'hpp';

import { getQueueHealth } from '../lib/bullmq';
import { errorHandler, notFoundHandler } from '../middlewares/error.middleware';
import { requestLogger } from '../middlewares/logger.middleware';
import { apiRateLimiter } from '../middlewares/rateLimit.middleware';
import { ApiError } from '../utils/ApiError';
import { ApiResponse } from '../utils/ApiResponse';
import { getMongoHealth } from './config/db';
import { env } from './config/env';
import { getRedisHealth } from './config/redis';

const resolveCorsOrigin = (): CorsOptions['origin'] => {
  if (env.CORS_ORIGIN.trim() === '*') {
    return true;
  }

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(
      new ApiError(403, 'Origin is not allowed by CORS policy', 'CORS_FORBIDDEN', {
        origin,
      }),
    );
  };
};

const buildHealthSnapshot = () => {
  const mongo = getMongoHealth();
  const redis = getRedisHealth();
  const queues = getQueueHealth();
  const isReady = mongo.isReady && redis.cache.isReady && redis.queue.isReady && queues.isReady;

  return {
    status: isReady ? 'ready' : 'degraded',
    environment: env.NODE_ENV,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    services: {
      mongo,
      redis,
      queues,
    },
  };
};

const buildHealthResponse = () => {
  const snapshot = buildHealthSnapshot();

  if (env.HEALTHCHECK_INCLUDE_DETAILS) {
    return snapshot;
  }

  return {
    status: snapshot.status,
    environment: snapshot.environment,
    uptimeSeconds: snapshot.uptimeSeconds,
  };
};

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

app.use(requestLogger);
app.use(helmet());
app.use(
  cors({
    origin: resolveCorsOrigin(),
    credentials: env.CORS_CREDENTIALS,
  }),
);
app.use(compression());
app.use(hpp());
app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: env.REQUEST_BODY_LIMIT }));

app.get('/', (_request, response) => {
  response.status(200).json(
    ApiResponse.success({
      message: `${env.APP_NAME} is running`,
      data: {
        service: env.APP_NAME,
        environment: env.NODE_ENV,
        apiPrefix: env.API_PREFIX,
      },
    }),
  );
});

app.get('/health/live', (_request, response) => {
  response.status(200).json(
    ApiResponse.success({
      message: 'Service is alive',
      data: {
        status: 'alive',
      },
    }),
  );
});

app.get('/health', (_request, response) => {
  const snapshot = buildHealthResponse();
  const statusCode = snapshot.status === 'ready' ? 200 : 503;

  response.status(statusCode).json(
    ApiResponse.success({
      message: 'Health check completed',
      data: snapshot,
    }),
  );
});

app.get('/health/ready', (_request, response) => {
  const snapshot = buildHealthResponse();
  const statusCode = snapshot.status === 'ready' ? 200 : 503;

  response.status(statusCode).json(
    ApiResponse.success({
      message: 'Readiness check completed',
      data: snapshot,
    }),
  );
});

app.use(apiRateLimiter);

app.get(env.API_PREFIX, (_request, response) => {
  response.status(200).json(
    ApiResponse.success({
      message: 'CredLens backend foundation is ready',
      data: {
        service: env.APP_NAME,
        phase: 'phase-0',
        queues: getQueueHealth().queues,
      },
    }),
  );
});

app.use(notFoundHandler);
app.use(errorHandler);
