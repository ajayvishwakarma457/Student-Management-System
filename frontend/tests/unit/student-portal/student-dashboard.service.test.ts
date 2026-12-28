import { beforeEach, describe, expect, it, vi } from 'vitest';

import { studentPortalService } from
  '../../../src/features/student-portal/services/student-portal.service';

import type { StudentDashboard } from
  '../../../src/features/student-portal/types/student-portal.types';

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

const dashboard: StudentDashboard = {
  studentId: 'student-profile-1',
  studentName: 'Test Student',
  statistics: {
    totalCourses: 1, totalSubjects: 1, totalAttendance: 1,
    attendancePercentage: 100, upcomingExams: 0, totalResults: 0,
    passedExams: 0, failedExams: 0, overallPercentage: null,
  },
  courses: [{ id: 'course-1', name: 'Backend Development',
    details: 'CRS001', description: 'Learn Node.js', status: 'ACTIVE' }],
  exams: [],
  performance: [],
};

describe('Student dashboard API service', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({
      success: true,
      message: 'Resource retrieved successfully',
      data: dashboard,
    });
  });

  it('calls the dashboard endpoint exactly once', async () => {
    await studentPortalService.getDashboard();

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      '/student/dashboard',
      { signal: undefined }
    );
  });

  it('returns the unwrapped dashboard data', async () => {
    expect(await studentPortalService.getDashboard())
      .toEqual(dashboard);
  });

  it('forwards the cancellation signal', async () => {
    const controller = new AbortController();

    await studentPortalService.getDashboard(controller.signal);

    expect(get).toHaveBeenCalledWith(
      '/student/dashboard',
      { signal: controller.signal }
    );
  });

  it('preserves empty lists, zero counts and null percentages', async () => {
    const empty: StudentDashboard = {
      ...dashboard,
      courses: [],
      exams: [],
      performance: [],
      statistics: {
        totalCourses: 0, totalSubjects: 0, totalAttendance: 0,
        attendancePercentage: null, upcomingExams: 0, totalResults: 0,
        passedExams: 0, failedExams: 0, overallPercentage: null,
      },
    };

    get.mockResolvedValue({ success: true, data: empty });

    expect(await studentPortalService.getDashboard())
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

    await expect(studentPortalService.getDashboard())
      .rejects.toBe(error);

    expect(get).toHaveBeenCalledTimes(1);
  });
});
