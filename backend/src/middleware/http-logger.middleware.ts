import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { logger } from '../config/logger.js';

export const httpLogger = pinoHttp({
  logger,
  wrapSerializers: false,
  serializers: {
    req: (req) => ({ id: req.id, method: req.method }),
    res: (res) => ({ statusCode: res.statusCode }),
    err: () => ({ type: 'RequestError' }),
  },

  genReqId: (_req, res) => {
    const requestId = randomUUID();

    res.setHeader('X-Request-Id', requestId);

    return requestId;
  },

  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) {
      return 'error';
    }

    if (res.statusCode >= 400) {
      return 'warn';
    }

    return 'info';
  },

  customSuccessMessage: () => {
    return 'HTTP request completed';
  },

  customErrorMessage: () => {
    return 'HTTP request failed';
  },
});