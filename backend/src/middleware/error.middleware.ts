import { auditRejection, ScopeDeniedError } from '../utils/security-audit.js';
import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

import { ApiError } from '../utils/api-error.js';

export const errorMiddleware: ErrorRequestHandler = (
  error,
  req,
  res,
  next
) => {
  if (error instanceof ScopeDeniedError) {
    auditRejection(req, { action: error.confirmed ? 'OWNERSHIP_VIOLATION' : 'SCOPE_ACCESS_REJECTED', resourceType: 'API', severity: error.confirmed ? 'HIGH' : 'WARNING', reasonCode: error.confirmed ? 'OWNERSHIP_DENIED' : 'SCOPE_NOT_FOUND' });
  }
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = 500;
  let message = 'Internal server error';
  let errors: unknown[] = [];

  // Custom application errors
  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = [];
  }

  // Zod validation errors
  else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';

    errors = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: 'Invalid field value',
    }));
  }

  // Mongoose validation errors
  else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Database validation failed';

    errors = Object.values(error.errors).map((err) => ({
      field: err.path,
      message: 'Invalid field value',
    }));
  }

  // Invalid MongoDB ObjectId or cast errors
  else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid field value';
  }

  // MongoDB duplicate key errors
  else if (
    error instanceof mongoose.mongo.MongoServerError &&
    error.code === 11000
  ) {
    statusCode = 409;
    message = 'Record already exists';
  }

  // Malformed JSON request
  else if (error?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body';
  }

  // Request body too large
  else if (error?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body too large';
  }

  else if (error?.type === 'encoding.unsupported' || error?.type === 'charset.unsupported') {
    statusCode = 415;
    message = 'Unsupported request encoding or charset';
  }
  else if (error?.type === 'request.aborted' || error?.type === 'request.size.invalid') {
    statusCode = 400;
    message = 'Invalid or incomplete request body';
  }

  if (statusCode >= 500) {
    message = 'Internal server error';
    errors = [];
  }

  // Structured error logging
  if (statusCode >= 500) {
    req.log.error(
      {
        errorName: error instanceof Error
          ? error.name
          : 'UnknownError',
        statusCode,
      },
      'Application error'
    );
  } else {
    req.log.warn(
      { statusCode },
      'Client request error'
    );
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    errors,
    requestId: req.id,
  });
};
