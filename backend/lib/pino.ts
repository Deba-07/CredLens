import pino from 'pino';

import { loggerOptions } from '../src/config/logger';

export const logger = pino(loggerOptions);
