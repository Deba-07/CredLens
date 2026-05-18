import type { Logger } from 'pino';

declare global {
  namespace Express {
    interface Request {
      id: string;
      log: Logger;
    }

    interface Response {
      log: Logger;
    }
  }
}

export {};
