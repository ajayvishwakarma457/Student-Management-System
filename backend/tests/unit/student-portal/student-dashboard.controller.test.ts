import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type {
  Request,
  Response,
} from 'express';

import { UserRole } from '../../../src/constants/roles.js';

import {
  studentPortalController,
} from '../../../src/modules/student-portal/student-portal.controller.js';

const mocks = vi.hoisted(() => ({
  getDashboard: vi.fn(),
}));

vi.mock(
  '../../../src/modules/student-portal/student-portal.service.js',
  () => ({
    studentPortalService: {
      getDashboard: mocks.getDashboard,
    },
  })
);

const user = {
  id: 'student-user-id',
  name: 'Rahul Sharma',
  email: 'rahul@example.com',
  role: UserRole.STUDENT,
};

const dashboard = {
  studentId: 'student-profile-id',
  studentName: 'Rahul Kumar Sharma',

  statistics: {
    totalCourses: 1,
    totalSubjects: 1,
    totalAttendance: 1,
    attendancePercentage: 100,
    upcomingExams: 0,
    totalResults: 0,
    passedExams: 0,
    failedExams: 0,
    overallPercentage: null,
  },

  courses: [],
  exams: [],
  performance: [],
};

function createResponse() {
  return {
    setHeader: vi.fn().mockReturnThis(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

describe('Student Dashboard Controller', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.getDashboard.mockResolvedValue(
      dashboard
    );
  });

  it('returns HTTP 200 and the dashboard response', async () => {
    const req = {
      user,
      query: {},
    } as unknown as Request;

    const res = createResponse();

    await studentPortalController.getDashboard(
      req,
      res as unknown as Response
    );

    expect(
      mocks.getDashboard
    ).toHaveBeenCalledWith(user);

    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store'
    );

    expect(res.status).toHaveBeenCalledWith(
      200
    );

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Resource retrieved successfully',
      data: dashboard,
    });
  });

  it.each([
    { invalid: 'true' },
    { studentId: 'another-student-id' },
  ])(
    'rejects unsupported query parameters: %j',
    async query => {
      const req = {
        user,
        query,
      } as unknown as Request;

      const res = createResponse();

      await expect(
        studentPortalController.getDashboard(
          req,
          res as unknown as Response
        )
      ).rejects.toMatchObject({
        name: 'ZodError',
      });

      expect(
        mocks.getDashboard
      ).not.toHaveBeenCalled();
    }
  );

  it('rejects missing authenticated user', async () => {
    const req = {
      query: {},
    } as unknown as Request;

    const res = createResponse();

    await expect(
      studentPortalController.getDashboard(
        req,
        res as unknown as Response
      )
    ).rejects.toMatchObject({
      statusCode: 401,
    });

    expect(
      mocks.getDashboard
    ).not.toHaveBeenCalled();
  });

  it('propagates service errors', async () => {
    mocks.getDashboard.mockRejectedValue(
      new Error('Dashboard unavailable')
    );

    const req = {
      user,
      query: {},
    } as unknown as Request;

    const res = createResponse();

    await expect(
      studentPortalController.getDashboard(
        req,
        res as unknown as Response
      )
    ).rejects.toThrow('Dashboard unavailable');

    expect(
      res.json
    ).not.toHaveBeenCalled();
  });
});