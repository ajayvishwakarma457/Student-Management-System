import { env } from '../../../config/env';

import { apiClient } from '../../../lib/axios';

import type {
  ApiResponse,
} from '../../../types/api.types';

import type {
  AdminDashboardData,
} from '../types/dashboard.types';

export const dashboardService = {
  async getAdminDashboard(
    signal?: AbortSignal
  ): Promise<AdminDashboardData> {
    signal?.throwIfAborted();

    // Explicit development-only mock mode.
    if (
      env.IS_DEVELOPMENT &&
      env.ENABLE_MOCK_AUTH
    ) {
      const { dashboardMock } = await import(
        '../mocks/dashboard.mock'
      );

      signal?.throwIfAborted();

      return structuredClone(dashboardMock);
    }

    // Real backend API.
    const response = await apiClient.get<
      ApiResponse<AdminDashboardData>
    >('/dashboard', {
      signal,
    });

    return response.data.data;
  },
};