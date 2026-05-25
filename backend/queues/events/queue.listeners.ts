import { logger } from '../../lib/pino';
import { getQueueEvents, initializeQueueEvents } from './queue.events';

let listenersRegistered = false;

export const registerQueueEventListeners = async () => {
  if (listenersRegistered) {
    return;
  }

  await initializeQueueEvents();

  getQueueEvents().forEach((queueEvents, queueName) => {
    queueEvents.on('completed', ({ jobId }) => {
      logger.info({ queueName, jobId }, 'Queue job completed');
    });

    queueEvents.on('failed', ({ jobId, failedReason }) => {
      logger.warn({ queueName, jobId, failedReason }, 'Queue job failed');
    });

    queueEvents.on('stalled', ({ jobId }) => {
      logger.warn({ queueName, jobId }, 'Queue job stalled');
    });

    queueEvents.on('error', (error) => {
      logger.error({ queueName, err: error }, 'Queue events stream error');
    });
  });

  listenersRegistered = true;

  logger.info('BullMQ queue listeners registered');
};
