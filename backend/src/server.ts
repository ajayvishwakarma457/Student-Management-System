import type { Server } from 'node:http';

import app from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import {connectDB,disconnectDB} from './config/database.js';

let server: Server | undefined;
let isShuttingDown = false;

const startServer = async (): Promise<void> => {
  try {
    await connectDB();

    server = app.listen(env.PORT, () => {
      logger.info(
        {
          port: env.PORT,
          environment: env.NODE_ENV,
        },
        'Server started successfully'
      );
    });

    server.requestTimeout = 30_000;
    server.headersTimeout = 15_000;
    server.keepAliveTimeout = 5_000;

    server.on('error', (error) => {
      logger.fatal({ err: error }, 'HTTP server error');
      void shutdown('SERVER_ERROR', 1);
    });
  } catch (error) {
    logger.fatal({ err: error }, 'Application startup failed');
    void shutdown('STARTUP_ERROR', 1);
  }
};

const shutdown = async (
  signal: string,
  exitCode = 0
): Promise<void> => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown initiated');

  const timeout = setTimeout(() => {
    logger.error('Graceful shutdown timed out');
    process.exit(1);
  }, 10000);

  timeout.unref();

  try {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await disconnectDB();

    logger.info('Graceful shutdown completed');

    process.exitCode = exitCode;
  } catch (error) {
    logger.error({ err: error }, 'Graceful shutdown failed');
    process.exitCode = 1;
  } finally {
    clearTimeout(timeout);
  }
};

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

void startServer();
