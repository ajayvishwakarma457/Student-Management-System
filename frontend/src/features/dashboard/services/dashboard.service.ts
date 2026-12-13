import { env } from '../../../config/env';

import type {
  AdminDashboardData,
} from '../types/dashboard.types';

export const dashboardService = {
  async getAdminDashboard(
    signal?: AbortSignal
  ): Promise<AdminDashboardData> {
    if (
      !env.IS_DEVELOPMENT ||
      !env.ENABLE_MOCK_AUTH
    ) {
      throw new Error(
        'Dashboard mock service is disabled.'
      );
    }

    signal?.throwIfAborted();

    const { dashboardMock } = await import(
      '../mocks/dashboard.mock'
    );

    signal?.throwIfAborted();

    return structuredClone(dashboardMock);
  },
};