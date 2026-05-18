import mongoose, { type ConnectOptions } from 'mongoose';

import { logger } from '../../lib/pino';
import { env, isProduction } from './env';

const connectionStateMap: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) {
    return;
  }

  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    logger.info(
      {
        database: mongoose.connection.name,
        host: mongoose.connection.host,
      },
      'MongoDB connected',
    );
  });

  mongoose.connection.on('error', (error) => {
    logger.error({ err: error }, 'MongoDB connection error');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });
};

export const connectToDatabase = async () => {
  attachConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  const connectionOptions: ConnectOptions = {
    autoIndex: !isProduction,
    serverSelectionTimeoutMS: env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
  };

  if (env.MONGODB_DB_NAME) {
    connectionOptions.dbName = env.MONGODB_DB_NAME;
  }

  await mongoose.connect(env.MONGODB_URI, connectionOptions);

  return mongoose.connection;
};

export const disconnectFromDatabase = async () => {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
};

export const getMongoHealth = () => {
  const readyState = mongoose.connection.readyState;

  return {
    state: connectionStateMap[readyState] ?? 'unknown',
    isReady: readyState === 1,
    host: mongoose.connection.host || null,
    database: mongoose.connection.name || env.MONGODB_DB_NAME || null,
  };
};
