import { QueueEvents } from 'bullmq';

import { logger } from '../../lib/pino';
import { env } from '../../src/config/env';
import { createBullMqConnection } from '../../src/config/redis';
import { queueNames, type QueueName } from '../../src/constants/queues';

const queueEventsRegistry = new Map<QueueName, QueueEvents>();

export const initializeQueueEvents = async () => {
  if (queueEventsRegistry.size > 0) {
    return queueEventsRegistry;
  }

  queueNames.forEach((queueName) => {
    queueEventsRegistry.set(
      queueName,
      new QueueEvents(queueName, {
        connection: createBullMqConnection(),
        prefix: env.QUEUE_PREFIX,
      }),
    );
  });

  await Promise.all(
    [...queueEventsRegistry.values()].map((queueEvents) => queueEvents.waitUntilReady()),
  );

  logger.info({ queues: [...queueEventsRegistry.keys()] }, 'BullMQ queue events initialized');

  return queueEventsRegistry;
};

export const getQueueEvents = () => queueEventsRegistry;

export const closeQueueEvents = async () => {
  await Promise.all([...queueEventsRegistry.values()].map((queueEvents) => queueEvents.close()));
  queueEventsRegistry.clear();
  logger.info('BullMQ queue events closed');
};
