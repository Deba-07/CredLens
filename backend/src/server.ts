import http from 'node:http';

import { closeQueueInfrastructure, initializeQueueInfrastructure } from '../lib/bullmq';
import { logger } from '../lib/pino';
import { closeQueueEvents } from '../queues/events/queue.events';
import { registerQueueEventListeners } from '../queues/events/queue.listeners';
import { app } from './app';
import { connectToDatabase, disconnectFromDatabase } from './config/db';
import { env } from './config/env';
import { connectRedis, disconnectRedis } from './config/redis';

let server: http.Server | null = null;
let isShuttingDown = false;
let processHandlersBound = false;

const closeHttpServer = async () => {
  if (!server) {
    return;
  }

  server.closeIdleConnections?.();

  await new Promise<void>((resolve, reject) => {
    server?.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
};

const shutdown = async (reason: string, exitCode = 0) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info({ reason }, 'Graceful shutdown started');

  const timeout = setTimeout(() => {
    logger.fatal(
      {
        reason,
        timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
      },
      'Graceful shutdown timed out',
    );

    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);

  timeout.unref();

  try {
    await closeHttpServer();
    await closeQueueEvents();
    await closeQueueInfrastructure();
    await disconnectRedis();
    await disconnectFromDatabase();

    clearTimeout(timeout);

    logger.info({ reason }, 'Graceful shutdown completed');
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(timeout);

    logger.fatal({ reason, err: error }, 'Graceful shutdown failed');
    process.exit(1);
  }
};

const bindProcessHandlers = () => {
  if (processHandlersBound) {
    return;
  }

  processHandlersBound = true;

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.on('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'Unhandled promise rejection');
    void shutdown('unhandledRejection', 1);
  });

  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'Uncaught exception');
    void shutdown('uncaughtException', 1);
  });
};

const startHttpServer = async () => {
  server = http.createServer(app);

  await new Promise<void>((resolve, reject) => {
    const handleError = (error: Error) => {
      server?.off('error', handleError);
      reject(error);
    };

    server?.once('error', handleError);
    server?.listen(env.PORT, env.HOST, () => {
      server?.off('error', handleError);
      resolve();
    });
  });

  logger.info(
    {
      host: env.HOST,
      port: env.PORT,
      environment: env.NODE_ENV,
    },
    `${env.APP_NAME} listening`,
  );
};

const bootstrap = async () => {
  try {
    bindProcessHandlers();

    await connectToDatabase();
    await connectRedis();
    await initializeQueueInfrastructure();
    await registerQueueEventListeners();
    await startHttpServer();
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to bootstrap application');

    await closeQueueEvents().catch(() => undefined);
    await closeQueueInfrastructure().catch(() => undefined);
    await disconnectRedis().catch(() => undefined);
    await disconnectFromDatabase().catch(() => undefined);

    process.exit(1);
  }
};

void bootstrap();
