import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';

import { validateRequestEnvelope, validateJsonBody } from './middleware/request-security.middleware.js';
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

// HTTP security headers: retain Helmet defaults, except HTTPS-only
// browser policies during local development and testing.
const isProduction = env.NODE_ENV === 'production';

app.use(
  helmet({
    strictTransportSecurity: isProduction ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': isProduction ? [] : null,
      },
    },
  })
);

app.use(cors(corsOptions));

app.use('/api/v1', globalApiLimiter);

app.use('/api/v1', validateRequestEnvelope);
app.use('/api/v1', express.json({ limit: '1mb', strict: true, inflate: false }));
app.use('/api/v1', validateJsonBody);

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
