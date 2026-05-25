import Redis, { type RedisOptions } from 'ioredis';

import { logger } from '../../lib/pino';
import { env } from './env';

const attachedRedisListeners = new Set<string>();
const redisBaseOptions: RedisOptions = {
  lazyConnect: true,
  connectTimeout: env.REDIS_CONNECT_TIMEOUT_MS,
};

export const redisClient = new Redis(env.REDIS_URL, {
  ...redisBaseOptions,
  maxRetriesPerRequest: env.REDIS_MAX_RETRIES_PER_REQUEST,
});

export const bullmqRedisConnection = new Redis(env.REDIS_URL, {
  ...redisBaseOptions,
  maxRetriesPerRequest: null,
});

export const createBullMqConnection = () =>
  new Redis(env.REDIS_URL, {
    ...redisBaseOptions,
    maxRetriesPerRequest: null,
  });

const attachRedisListeners = (client: Redis, label: string) => {
  if (attachedRedisListeners.has(label)) {
    return;
  }

  attachedRedisListeners.add(label);

  client.on('connect', () => {
    logger.info({ client: label }, 'Redis socket connected');
  });

  client.on('ready', () => {
    logger.info({ client: label }, 'Redis ready');
  });

  client.on('reconnecting', () => {
    logger.warn({ client: label }, 'Redis reconnecting');
  });

  client.on('end', () => {
    logger.warn({ client: label }, 'Redis connection ended');
  });

  client.on('error', (error) => {
    logger.error({ client: label, err: error }, 'Redis error');
  });
};

const waitForReady = async (client: Redis) => {
  if (client.status === 'ready') {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const handleReady = () => {
      cleanup();
      resolve();
    };

    const handleError = (error: Error) => {
      cleanup();
      reject(error);
    };

    const cleanup = () => {
      client.off('ready', handleReady);
      client.off('error', handleError);
    };

    client.on('ready', handleReady);
    client.on('error', handleError);
  });
};

const ensureConnected = async (client: Redis) => {
  if (client.status === 'ready') {
    return;
  }

  if (client.status === 'wait' || client.status === 'end') {
    await client.connect();
  }

  await waitForReady(client);
};

const closeRedisClient = async (client: Redis) => {
  if (client.status === 'wait' || client.status === 'end') {
    return;
  }

  if (client.status === 'ready' || client.status === 'connect') {
    try {
      await client.quit();
      return;
    } catch (error) {
      logger.warn({ err: error }, 'Redis quit failed, forcing disconnect');
    }
  }

  client.disconnect();
};

export const connectRedis = async () => {
  attachRedisListeners(redisClient, 'redis-cache');
  attachRedisListeners(bullmqRedisConnection, 'redis-bullmq');

  await Promise.all([ensureConnected(redisClient), ensureConnected(bullmqRedisConnection)]);
};

export const disconnectRedis = async () => {
  await Promise.all([closeRedisClient(redisClient), closeRedisClient(bullmqRedisConnection)]);
};

export const getRedisHealth = () => {
  return {
    cache: {
      status: redisClient.status,
      isReady: redisClient.status === 'ready',
    },
    queue: {
      status: bullmqRedisConnection.status,
      isReady: bullmqRedisConnection.status === 'ready',
    },
  };
};
