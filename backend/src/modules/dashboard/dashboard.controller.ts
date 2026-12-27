import type { RequestHandler } from 'express';

import { dashboardService } from './dashboard.service.js';

import { ApiResponse } from '../../utils/api-response.js';

export const dashboardController = {
  // Get complete Admin Dashboard data
  getAdminDashboard: (async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const dashboard =
      await dashboardService.getAdminDashboard();

    res.status(200).json(
      new ApiResponse(
        200,
        dashboard,
        'Dashboard retrieved successfully'
      )
    );
  }) satisfies RequestHandler,
};