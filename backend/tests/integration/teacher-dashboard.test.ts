import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
} from 'vitest';

import express from 'express';

import { Types } from 'mongoose';

import { once } from 'node:events';

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { UserRole } from '../../src/constants/roles.js';

import {
  TeacherStatus,
} from '../../src/modules/teachers/teacher.types.js';

import {
  generateAccessToken,
} from '../../src/utils/jwt.js';

import {
  httpLogger,
} from '../../src/middleware/http-logger.middleware.js';

import {
  errorMiddleware,
} from '../../src/middleware/error.middleware.js';

import teacherRouter from '../../src/routes/teacher.routes.js';

// Mock database operations
const mocks = vi.hoisted(() => ({
  findUserById: vi.fn(),
  findTeacherByUserId: vi.fn(),
  getDashboardData: vi.fn(),
}));

// Isolated test environment
vi.mock('../../src/config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',

    JWT_SECRET:
      'teacher-dashboard-test-secret-not-for-production',

    JWT_EXPIRES_IN: '15m',
    JWT_SESSION_MAX_AGE_SECONDS: 3600,
  },

  durationSeconds: () => 900,
}));

vi.mock(
  '../../src/modules/users/user.model.js',
  () => ({
    User: {
      findById: mocks.findUserById,
    },
  })
);

vi.mock(
  '../../src/modules/teachers/teacher.repository.js',
  () => ({
    teacherRepository: {
      findByUserId: mocks.findTeacherByUserId,
    },
  })
);

vi.mock(
  '../../src/modules/students/student.repository.js',
  () => ({
    studentRepository: {},
  })
);

vi.mock(
  '../../src/modules/teacher-portal/teacher-portal.repository.js',
  () => ({
    teacherPortalRepository: {
      getDashboardData: mocks.getDashboardData,
    },
  })
);

vi.mock(
  '../../src/modules/results/result.service.js',
  () => ({
    resultService: {},
  })
);

vi.mock(
  '../../src/modules/exams/exam.service.js',
  () => ({
    examService: {},
  })
);

vi.mock(
  '../../src/modules/attendance/attendance.service.js',
  () => ({
    attendanceService: {},
  })
);

vi.mock(
  '../../src/utils/security-audit.js',
  () => ({
    auditRejection: vi.fn(),

    ScopeDeniedError: class extends Error {
      confirmed = false;
    },
  })
);

// Test fixtures
const userId = new Types.ObjectId();
const teacherId = new Types.ObjectId();

const secondUserId = new Types.ObjectId();
const secondTeacherId = new Types.ObjectId();

const courseId = new Types.ObjectId();
const subjectId = new Types.ObjectId();

const teacher = {
  _id: teacherId,
  userId,
  firstName: 'Test',
  lastName: 'Teacher',
  status: TeacherStatus.ACTIVE,
};

const endpoint = '/api/v1/teacher/dashboard';

function mockUser(
  role: UserRole = UserRole.TEACHER,
  id = userId,
  isActive = true,
  tokenVersion = 0
) {
  mocks.findUserById.mockReturnValue({
    select: () => ({
      lean: () => ({
        exec: async () => ({
          _id: id,
          name: 'Test User',
          email: 'teacher@example.com',
          role,
          isActive,
          tokenVersion,
        }),
      }),
    }),
  });
}

function createToken(
  role: UserRole = UserRole.TEACHER,
  id = userId,
  tokenVersion = 0
) {
  const deadline =
    Math.floor(Date.now() / 1000) + 3600;

  return generateAccessToken(
    id.toString(),
    role,
    tokenVersion,
    deadline
  );
}

function createDashboardData() {
  return {
    courses: [
      {
        _id: courseId,
        name: 'Backend Development',
        courseCode: 'CRS001',
        status: 'ACTIVE',
      },
    ],

    subjects: [
      {
        _id: subjectId,
        courseId,
        name: 'Node.js Fundamentals',
      },
    ],

    upcomingExams: [],

    totalCourses: 1,
    totalSubjects: 1,
    totalStudents: 1,
    totalExams: 1,
    scheduledExams: 0,
    totalResults: 0,

    totalAttendance: 1,
    attendedRecords: 1,
    passedResults: 0,
  };
}

// Isolated Express application
const app = express();

app.set('query parser', 'simple');
app.use(httpLogger);
app.use('/api/v1/teacher', teacherRouter);
app.use(errorMiddleware);

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = app.listen(0, '127.0.0.1');

  await once(server, 'listening');

  const address = server.address() as AddressInfo;

  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
});

beforeEach(() => {
  vi.resetAllMocks();

  mockUser();

  mocks.findTeacherByUserId.mockResolvedValue(
    teacher
  );

  mocks.getDashboardData.mockResolvedValue(
    createDashboardData()
  );
});

async function requestDashboard(
  path = endpoint,
  token?: string
) {
  return fetch(`${baseUrl}${path}`, {
    method: 'GET',

    headers: {
      Connection: 'close',

      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
    },
  });
}

describe('Teacher Dashboard API Integration', () => {
  // Test 1
  it('should return dashboard data for an active teacher', async () => {
    const response = await requestDashboard(
      endpoint,
      createToken()
    );

    const body = await response.json();

    expect(response.status).toBe(200);

    expect(response.headers.get('cache-control'))
      .toBe('no-store');

    expect(body).toMatchObject({
      success: true,

      data: {
        teacherId: teacherId.toString(),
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

        upcomingExams: [],
      },
    });
  });

  // Test 2
  it('should reject requests without an access token', async () => {
    const response =
      await requestDashboard();

    expect(response.status).toBe(401);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 3
  it('should reject invalid access tokens', async () => {
    const response = await requestDashboard(
      endpoint,
      'invalid-token'
    );

    expect(response.status).toBe(401);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 4
  it('should reject ADMIN users', async () => {
    mockUser(UserRole.ADMIN);

    const response = await requestDashboard(
      endpoint,
      createToken(UserRole.ADMIN)
    );

    expect(response.status).toBe(403);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 5
  it('should reject STUDENT users', async () => {
    mockUser(UserRole.STUDENT);

    const response = await requestDashboard(
      endpoint,
      createToken(UserRole.STUDENT)
    );

    expect(response.status).toBe(403);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 6
  it('should reject unsupported query parameters', async () => {
    const response = await requestDashboard(
      `${endpoint}?invalid=true`,
      createToken()
    );

    expect(response.status).toBe(400);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 7
  it('should reject a teacherId supplied in the query', async () => {
    const response = await requestDashboard(
      `${endpoint}?teacherId=${secondTeacherId}`,
      createToken()
    );

    expect(response.status).toBe(400);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 8
  it('should reject inactive user accounts', async () => {
    mockUser(
      UserRole.TEACHER,
      userId,
      false
    );

    const response = await requestDashboard(
      endpoint,
      createToken()
    );

    expect(response.status).toBe(403);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 9
  it('should reject invalidated sessions', async () => {
    mockUser(
      UserRole.TEACHER,
      userId,
      true,
      1
    );

    const response = await requestDashboard(
      endpoint,
      createToken(
        UserRole.TEACHER,
        userId,
        0
      )
    );

    expect(response.status).toBe(401);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 10
  it('should reject users without a teacher profile', async () => {
    mocks.findTeacherByUserId.mockResolvedValue(
      null
    );

    const response = await requestDashboard(
      endpoint,
      createToken()
    );

    const body = await response.json();

    expect(response.status).toBe(403);

    expect(body).toMatchObject({
      success: false,
      message: 'Active teacher profile required',
    });

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 11
  it('should reject inactive teacher profiles', async () => {
    mocks.findTeacherByUserId.mockResolvedValue({
      ...teacher,
      status: TeacherStatus.INACTIVE,
    });

    const response = await requestDashboard(
      endpoint,
      createToken()
    );

    expect(response.status).toBe(403);

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 12
  it('should use the second authenticated teachers own profile ID', async () => {
    mockUser(
      UserRole.TEACHER,
      secondUserId
    );

    mocks.findTeacherByUserId.mockResolvedValue({
      ...teacher,
      _id: secondTeacherId,
      userId: secondUserId,
      firstName: 'Second',
    });

    const response = await requestDashboard(
      endpoint,
      createToken(
        UserRole.TEACHER,
        secondUserId
      )
    );

    const body = await response.json();

    expect(response.status).toBe(200);

    expect(
      mocks.findTeacherByUserId
    ).toHaveBeenCalledWith(
      secondUserId.toString()
    );

    expect(
      mocks.getDashboardData
    ).toHaveBeenCalledWith(
      secondTeacherId,
      expect.any(Date)
    );

    expect(body).toMatchObject({
      data: {
        teacherId: secondTeacherId.toString(),
        teacherName: 'Second Teacher',
      },
    });
  });

  // Test 13
  it('should handle repository failures without exposing internal details', async () => {
    mocks.getDashboardData.mockRejectedValue(
      new Error('Internal database failure')
    );

    const response = await requestDashboard(
      endpoint,
      createToken()
    );

    const body = await response.json();

    expect(response.status).toBe(500);

    expect(body).toMatchObject({
      success: false,
      statusCode: 500,
      message: 'Internal server error',
    });

    expect(
      JSON.stringify(body)
    ).not.toContain('Internal database failure');
  });
});