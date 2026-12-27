import { beforeEach, describe, expect, it, vi } from 'vitest';

import { teacherPortalService } from
  '../../../src/features/teacher-portal/services/teacher-portal.service';

import type { TeacherDashboard } from
  '../../../src/features/teacher-portal/types/teacher-portal.types';

import { ApiError } from '../../../src/utils/api-error';

const { get } = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock('../../../src/services/api.service', () => ({
  apiService: { get },
}));

vi.mock('../../../src/config/env', () => ({
  env: {
    IS_DEVELOPMENT: true,
    ENABLE_MOCK_AUTH: false,
  },
}));

vi.mock('../../../src/stores', () => ({
  useAuthStore: {
    getState: vi.fn(() => {
      throw new Error('Dashboard must not read mock identity');
    }),
  },
}));

const dashboard: TeacherDashboard = {
  teacherId: 'teacher-1',
  teacherName: 'Test Teacher',
  statistics: {
    totalCourses: 1,
    totalSubjects: 1,
    totalStudents: 1,
    totalExams: 1,
    scheduledExams: 0,
    totalResults: 0,
    attendancePercentage: 100,
    passPercentage: null,
  },
  courses: [{
    id: 'course-1',
    name: 'Backend Development',
    course: 'CRS001',
    description: '1 subject',
    status: 'ACTIVE',
  }],
  upcomingExams: [],
};

describe('Teacher dashboard API service', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({
      success: true,
      message: 'Resource retrieved successfully',
      data: dashboard,
    });
  });

  it('calls the dashboard endpoint exactly once', async () => {
    await teacherPortalService.getDashboard();

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      '/teacher/dashboard',
      { signal: undefined }
    );
  });

  it('returns the unwrapped dashboard data', async () => {
    expect(await teacherPortalService.getDashboard())
      .toEqual(dashboard);
  });

  it('forwards the cancellation signal', async () => {
    const controller = new AbortController();

    await teacherPortalService.getDashboard(controller.signal);

    expect(get).toHaveBeenCalledWith(
      '/teacher/dashboard',
      { signal: controller.signal }
    );
  });

  it('preserves empty lists, zero counts and null percentages', async () => {
    const empty: TeacherDashboard = {
      ...dashboard,
      courses: [],
      upcomingExams: [],
      statistics: {
        totalCourses: 0,
        totalSubjects: 0,
        totalStudents: 0,
        totalExams: 0,
        scheduledExams: 0,
        totalResults: 0,
        attendancePercentage: null,
        passPercentage: null,
      },
    };

    get.mockResolvedValue({ success: true, data: empty });

    expect(await teacherPortalService.getDashboard())
      .toEqual(empty);
  });

  it.each([
    new ApiError('Unauthorized', 'UNAUTHORIZED', 401),
    new ApiError('Forbidden', 'FORBIDDEN', 403),
    new ApiError('Server error', 'SERVER_ERROR', 500),
    new ApiError('Network error', 'NETWORK_ERROR'),
    new ApiError('Request cancelled', 'CANCELLED'),
  ])('propagates $code without mock fallback', async (error) => {
    get.mockRejectedValue(error);

    await expect(teacherPortalService.getDashboard())
      .rejects.toBe(error);

    expect(get).toHaveBeenCalledTimes(1);
  });
});
