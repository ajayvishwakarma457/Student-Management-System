import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),

  env: {
    IS_DEVELOPMENT: true,
    ENABLE_MOCK_AUTH: false,
  },
}));

vi.mock('../../../src/config/env', () => ({
  env: mocks.env,
}));

vi.mock('../../../src/lib/axios', () => ({
  apiClient: {
    get: mocks.get,
  },
}));

import { dashboardService } from
  '../../../src/features/dashboard/services/dashboard.service';

import { dashboardMock } from
  '../../../src/features/dashboard/mocks/dashboard.mock';

import type { AdminDashboardData } from
  '../../../src/features/dashboard/types/dashboard.types';

function createDashboardData(): AdminDashboardData {
  return {
    summary: {
      totalStudents: 1,
      totalTeachers: 1,
      totalCourses: 1,
      totalSubjects: 1,
      activeEnrollments: 1,
      attendanceRate: 100,
    },

    monthlyEnrollments: [
      {
        month: '2026-12',
        enrollments: 1,
      },
    ],

    studentDistribution: [
      {
        name: 'Computer Science',
        value: 1,
      },
    ],

    attendance: {
      present: 1,
      absent: 0,
      late: 0,
    },

    examPerformance: [],

    recentStudents: [],

    upcomingExams: [],

    recentActivities: [],
  };
}

function mockApiResponse(data: AdminDashboardData) {
  mocks.get.mockResolvedValueOnce({
    status: 200,

    data: {
      statusCode: 200,
      success: true,
      message: 'Dashboard retrieved successfully',
      data,
    },
  });
}

describe('dashboardService', () => {
  beforeEach(() => {
    mocks.get.mockReset();

    mocks.env.IS_DEVELOPMENT = true;
    mocks.env.ENABLE_MOCK_AUTH = false;
  });

  it('should fetch dashboard data from the real API endpoint', async () => {
    const data = createDashboardData();

    mockApiResponse(data);

    const result =
      await dashboardService.getAdminDashboard();

    expect(mocks.get).toHaveBeenCalledTimes(1);

    expect(mocks.get).toHaveBeenCalledWith(
      '/dashboard',
      {
        signal: undefined,
      }
    );

    expect(result).toEqual(data);
  });

  it('should forward the AbortSignal to Axios', async () => {
    const controller = new AbortController();

    mockApiResponse(createDashboardData());

    await dashboardService.getAdminDashboard(
      controller.signal
    );

    expect(mocks.get).toHaveBeenCalledWith(
      '/dashboard',
      {
        signal: controller.signal,
      }
    );
  });

  it('should reject an already aborted request', async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(
      dashboardService.getAdminDashboard(
        controller.signal
      )
    ).rejects.toMatchObject({
      name: 'AbortError',
    });

    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('should preserve a null attendance rate', async () => {
    const data = createDashboardData();

    data.summary.attendanceRate = null;

    data.attendance = {
      present: 0,
      absent: 0,
      late: 0,
    };

    mockApiResponse(data);

    const result =
      await dashboardService.getAdminDashboard();

    expect(result.summary.attendanceRate).toBeNull();
  });

  it.each([401, 403, 500])(
    'should propagate API error %i without falling back to mock data',
    async (statusCode) => {
      const error = Object.assign(
        new Error('Dashboard request failed'),
        { statusCode }
      );

      mocks.get.mockRejectedValueOnce(error);

      await expect(
        dashboardService.getAdminDashboard()
      ).rejects.toBe(error);

      expect(mocks.get).toHaveBeenCalledTimes(1);
    }
  );

  it('should return an independent fixture in development mock mode', async () => {
    mocks.env.ENABLE_MOCK_AUTH = true;

    const result =
      await dashboardService.getAdminDashboard();

    expect(result).toEqual(dashboardMock);

    expect(result).not.toBe(dashboardMock);

    expect(result.summary).not.toBe(
      dashboardMock.summary
    );

    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('should not return mock data outside development mode', async () => {
    mocks.env.IS_DEVELOPMENT = false;
    mocks.env.ENABLE_MOCK_AUTH = true;

    const data = createDashboardData();

    mockApiResponse(data);

    const result =
      await dashboardService.getAdminDashboard();

    expect(result).toEqual(data);

    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
});