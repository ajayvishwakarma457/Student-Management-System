
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import express from 'express';
import request from 'supertest';

import dashboardRoutes from '../../../src/modules/dashboard/dashboard.routes.js';

import {
  dashboardService,
} from '../../../src/modules/dashboard/dashboard.service.js';

import {
  errorMiddleware,
} from '../../../src/middleware/error.middleware.js';

import {
  httpLogger,
} from '../../../src/middleware/http-logger.middleware.js';

import {
  validateRequestEnvelope,
  validateJsonBody,
} from '../../../src/middleware/request-security.middleware.js';

import type {
  AdminDashboardData,
} from '../../../src/modules/dashboard/dashboard.types.js';

// Mock the dashboard service
vi.mock(
  '../../../src/modules/dashboard/dashboard.service.js',
  () => ({
    dashboardService: {
      getAdminDashboard: vi.fn(),
    },
  })
);

// Prevent database audit writes
vi.mock(
  '../../../src/modules/audit-logs/audit-log.service.js',
  () => ({
    auditLogService: {
      recordBestEffort: vi.fn().mockResolvedValue(undefined),
    },
  })
);

// Use an isolated test logger
vi.mock(
  '../../../src/config/logger.js',
  async () => {
    const { default: pino } = await import('pino');

    return {
      logger: pino({
        level: 'silent',
      }),
    };
  }
);

const service = vi.mocked(dashboardService);

const ENDPOINT = '/api/v1/dashboard';

// Test-only HTTP application.
// Authentication and RBAC are tested separately.
const app = express();

app.set('query parser', 'simple');

app.use(httpLogger);
app.use('/api/v1', validateRequestEnvelope);

app.use(
  '/api/v1',
  express.json({
    limit: '1mb',
    strict: true,
    inflate: false,
  })
);

app.use('/api/v1', validateJsonBody);

app.use(ENDPOINT, dashboardRoutes);

app.use(errorMiddleware);

// Dashboard response fixture
const dashboardData: AdminDashboardData = {
  summary: {
    totalStudents: 100,
    totalTeachers: 10,
    totalCourses: 5,
    totalSubjects: 20,
    activeEnrollments: 80,
    attendanceRate: 95,
  },

  monthlyEnrollments: Array.from(
    { length: 12 },
    (_, index) => ({
      month: `2026-${String(index + 1).padStart(2, '0')}`,
      enrollments: 0,
    })
  ),

  studentDistribution: [
    {
      name: 'Computer Science',
      value: 80,
    },
  ],

  attendance: {
    present: 90,
    absent: 5,
    late: 5,
  },

  examPerformance: [
    {
      subject: 'Mathematics',
      passed: 40,
      failed: 10,
    },
  ],

  recentStudents: [],
  upcomingExams: [],
  recentActivities: [],
};

describe('Dashboard Controller Integration', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    service.getAdminDashboard.mockResolvedValue(
      structuredClone(dashboardData)
    );
  });

  // 1. Successful dashboard request
  it('should return 200 and dashboard data', async () => {
    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      success: true,
      statusCode: 200,
      message: 'Dashboard retrieved successfully',
      data: dashboardData,
    });

    expect(service.getAdminDashboard)
      .toHaveBeenCalledTimes(1);
  });

  // 2. Response content type
  it('should return a JSON response', async () => {
    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(200);

    expect(response.headers['content-type'])
      .toContain('application/json');
  });

  // 3. Cache prevention
  it('should prevent dashboard response caching', async () => {
    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(200);

    expect(response.headers['cache-control'])
      .toBe('no-store');
  });

  // 4. Request ID
  it('should return a request ID header', async () => {
    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(200);

    expect(response.headers['x-request-id'])
      .toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
  });

  // 5. Unsupported query parameter
  it('should reject unsupported query parameters', async () => {
    const response = await request(app)
      .get(`${ENDPOINT}?limit=5`);

    expect(response.status).toBe(400);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 400,
      message: 'Validation failed',
    });

    expect(service.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 6. Multiple unsupported parameters
  it('should reject unsupported filters', async () => {
    const response =
      await request(app).get(
        `${ENDPOINT}?studentId=123&page=1`
      );

    expect(response.status).toBe(400);

    expect(service.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 7. Duplicate query parameters
  it('should reject duplicate query parameters', async () => {
    const response =
      await request(app).get(
        `${ENDPOINT}?limit=5&limit=10`
      );

    expect(response.status).toBe(400);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 400,
      message: 'Invalid or duplicate query parameter',
    });

    expect(service.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 8. Unsupported query structure
  it('should reject nested query parameters', async () => {
    const response =
      await request(app).get(
        `${ENDPOINT}?filter%5Bstatus%5D=ACTIVE`
      );

    expect(response.status).toBe(400);

    expect(service.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 9. Empty attendance data
  it('should return null attendance rate when data is unavailable', async () => {
    const emptyAttendanceData = {
      ...dashboardData,

      summary: {
        ...dashboardData.summary,
        attendanceRate: null,
      },

      attendance: {
        present: 0,
        absent: 0,
        late: 0,
      },
    };

    service.getAdminDashboard.mockResolvedValue(
      emptyAttendanceData
    );

    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(200);

    expect(response.body.data.summary.attendanceRate)
      .toBeNull();

    expect(response.body.data.attendance).toEqual({
      present: 0,
      absent: 0,
      late: 0,
    });
  });

  // 10. Service error handling
  it('should return a sanitized 500 response when the service fails', async () => {
    service.getAdminDashboard.mockRejectedValue(
      new Error('Internal database connection failure')
    );

    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(500);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      errors: [],
    });

    expect(response.body.requestId)
      .toBe(response.headers['x-request-id']);

    expect(JSON.stringify(response.body))
      .not.toContain(
        'Internal database connection failure'
      );

    expect(response.headers['cache-control'])
      .toBe('no-store');
  });
});
