import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';

import {
  validateRequestEnvelope,
  validateJsonBody,
} from './middleware/request-security.middleware.js';

import { globalApiLimiter } from './middleware/rate-limit.middleware.js';
import { httpLogger } from './middleware/http-logger.middleware.js';
import { notFoundMiddleware } from './middleware/not-found.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';

import { ApiResponse } from './utils/api-response.js';

import routes from './routes/index.js';

const app = express();

app.set('query parser', 'simple');

// Global middleware
app.use(httpLogger);

// Security headers
const isProduction = env.NODE_ENV === 'production';

app.use(
  helmet({
    strictTransportSecurity: isProduction
      ? undefined
      : false,

    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': isProduction
          ? []
          : null,
      },
    },
  })
);

// CORS configuration
app.use(cors(corsOptions));

// API rate limiting
app.use('/api/v1', globalApiLimiter);

// Request validation
app.use('/api/v1', validateRequestEnvelope);

app.use(
  '/api/v1',
  express.json({
    limit: '1mb',
    strict: true,
    inflate: false,
  })
);

app.use('/api/v1', validateJsonBody);

// Parse authentication cookies
app.use('/api/v1/auth', cookieParser());

// Root endpoint
app.get('/', (_req, res) => {
  res.status(200).json(
    new ApiResponse(
      200,
      null,
      'Student Management System API'
    )
  );
});

// Application routes
app.use('/', routes);

// Error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;