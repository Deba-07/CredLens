import { type JobsOptions, Queue, type QueueOptions } from 'bullmq';

import { env } from '../src/config/env';
import { bullmqRedisConnection } from '../src/config/redis';
import { QUEUE_NAMES } from '../src/constants/queues';
import { logger } from './pino';

const defaultJobOptions: JobsOptions = {
  attempts: env.BULLMQ_DEFAULT_JOB_ATTEMPTS,
  backoff: {
    type: 'exponential',
    delay: env.BULLMQ_DEFAULT_JOB_BACKOFF_MS,
  },
  removeOnComplete: {
    age: 24 * 60 * 60,
    count: 1000,
  },
  removeOnFail: {
    age: 7 * 24 * 60 * 60,
    count: 5000,
  },
};

const queueOptions: QueueOptions = {
  connection: bullmqRedisConnection,
  prefix: env.QUEUE_PREFIX,
  defaultJobOptions,
};

const createQueue = (name: string) => new Queue<Record<string, unknown>>(name, queueOptions);

export const queues = {
  resumeAnalysis: createQueue(QUEUE_NAMES.RESUME_ANALYSIS),
  githubAnalysis: createQueue(QUEUE_NAMES.GITHUB_ANALYSIS),
  reportGeneration: createQueue(QUEUE_NAMES.REPORT_GENERATION),
  candidateRanking: createQueue(QUEUE_NAMES.CANDIDATE_RANKING),
};

const registeredQueues = Object.values(queues);

export const initializeQueueInfrastructure = async () => {
  await Promise.all(registeredQueues.map((queue) => queue.waitUntilReady()));

  logger.info(
    {
      prefix: env.QUEUE_PREFIX,
      queues: registeredQueues.map((queue) => queue.name),
    },
    'BullMQ queues initialized',
  );
};

export const closeQueueInfrastructure = async () => {
  await Promise.all(registeredQueues.map((queue) => queue.close()));
  logger.info('BullMQ queues closed');
};

export const getQueueHealth = () => {
  return {
    status: bullmqRedisConnection.status,
    isReady: bullmqRedisConnection.status === 'ready',
    prefix: env.QUEUE_PREFIX,
    queues: registeredQueues.map((queue) => queue.name),
  };
};
