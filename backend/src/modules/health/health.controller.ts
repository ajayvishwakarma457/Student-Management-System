import type { RequestHandler } from 'express';

import { healthService } from './health.service.js';
import { ApiResponse } from '../../utils/api-response.js';

export const getHealth: RequestHandler = (_req, res) => {
  const health = healthService.getHealth();

  res.status(200).json(
    new ApiResponse(200, health, 'Application is running')
  );
};

export const getLiveness: RequestHandler = (_req, res) => {
  const health = healthService.getLiveness();

  res.status(200).json(
    new ApiResponse(200, health, 'Application is alive')
  );
};

export const getReadiness: RequestHandler = async (_req, res) => {
  const health = await healthService.getReadiness();

  const isReady = health.status === 'READY';
  const statusCode = isReady ? 200 : 503;

  res.status(statusCode).json({
    success: isReady,
    statusCode,
    data: health,
    message: isReady
      ? 'Application is ready'
      : 'Application is not ready',
  });
};