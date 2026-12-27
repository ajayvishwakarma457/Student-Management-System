import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { Types } from 'mongoose';

import { UserRole } from '../../../src/constants/roles.js';

import type {
  AuthUser,
} from '../../../src/modules/auth/auth.types.js';

import {
  ApiError,
} from '../../../src/utils/api-error.js';

import {
  teacherPortalService,
} from '../../../src/modules/teacher-portal/teacher-portal.service.js';

// Mock dependencies
const mocks = vi.hoisted(() => ({
  getTeacherByUserId: vi.fn(),
  getDashboardData: vi.fn(),
}));

vi.mock(
  '../../../src/utils/resource-ownership.js',
  () => ({
    getTeacherByUserId: mocks.getTeacherByUserId,
    getTeacherCourseIds: vi.fn(),
    getTeacherSubjectIds: vi.fn(),
  })
);

vi.mock(
  '../../../src/modules/teacher-portal/teacher-portal.repository.js',
  () => ({
    teacherPortalRepository: {
      getDashboardData: mocks.getDashboardData,
    },
  })
);

vi.mock(
  '../../../src/modules/results/result.service.js',
  () => ({
    resultService: {},
  })
);

vi.mock(
  '../../../src/modules/exams/exam.service.js',
  () => ({
    examService: {},
  })
);

vi.mock(
  '../../../src/modules/attendance/attendance.service.js',
  () => ({
    attendanceService: {},
  })
);

vi.mock(
  '../../../src/utils/security-audit.js',
  () => ({
    ScopeDeniedError: class extends Error {},
  })
);

// Test identifiers
const userId = new Types.ObjectId();
const teacherId = new Types.ObjectId();
const courseId = new Types.ObjectId();
const subjectId = new Types.ObjectId();
const secondSubjectId = new Types.ObjectId();
const examId = new Types.ObjectId();

const now = new Date('2026-12-27T10:00:00.000Z');

// Authenticated user fixture
const user: AuthUser = {
  id: userId.toString(),
  name: 'Test Teacher',
  email: 'teacher@example.com',
  role: UserRole.TEACHER,
};

const teacher = {
  _id: teacherId,
  userId,
  firstName: 'Test',
  lastName: 'Teacher',
  status: 'ACTIVE',
};

// Dashboard repository fixture
function createDashboardData() {
  return {
    courses: [
      {
        _id: courseId,
        courseCode: 'CRS001',
        name: 'Backend Development',
        description: 'Backend programming',
        status: 'ACTIVE',
      },
    ],

    subjects: [
      {
        _id: subjectId,
        courseId,
        name: 'Node.js Fundamentals',
      },
      {
        _id: secondSubjectId,
        courseId,
        name: 'TypeScript Fundamentals',
      },
    ],

    upcomingExams: [
      {
        _id: examId,
        subjectId,
        name: 'Final Examination',
        examDate: new Date(
          '2027-01-01T20:30:00.000Z'
        ),
        totalMarks: 100,
        passingMarks: 40,
      },
    ],

    totalCourses: 1,
    totalSubjects: 2,
    totalStudents: 3,
    totalExams: 2,
    scheduledExams: 1,
    totalResults: 3,

    totalAttendance: 4,
    attendedRecords: 3,
    passedResults: 2,
  };
}

describe('Teacher Dashboard Service', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.useFakeTimers();
    vi.setSystemTime(now);

    mocks.getTeacherByUserId.mockResolvedValue(
      teacher
    );

    mocks.getDashboardData.mockResolvedValue(
      createDashboardData()
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Test 1
  it('should return teacher identity and use the verified teacher ID', async () => {
    const result =
      await teacherPortalService.getDashboard(user);

    expect(result.teacherId).toBe(
      teacherId.toString()
    );

    expect(result.teacherName).toBe(
      'Test Teacher'
    );

    expect(
      mocks.getTeacherByUserId
    ).toHaveBeenCalledWith(user);

    expect(
      mocks.getDashboardData
    ).toHaveBeenCalledWith(teacherId, now);
  });

  // Test 2
  it('should return correct dashboard statistics', async () => {
    const result =
      await teacherPortalService.getDashboard(user);

    expect(result.statistics).toEqual({
      totalCourses: 1,
      totalSubjects: 2,
      totalStudents: 3,
      totalExams: 2,
      scheduledExams: 1,
      totalResults: 3,
      attendancePercentage: 75,
      passPercentage: 66.67,
    });
  });

  // Test 3
  it('should format assigned course information', async () => {
    const result =
      await teacherPortalService.getDashboard(user);

    expect(result.courses).toEqual([
      {
        id: courseId.toString(),
        name: 'Backend Development',
        course: 'CRS001',
        description: '2 subjects',
        status: 'ACTIVE',
      },
    ]);
  });

  // Test 4
  it('should format upcoming examination details in IST', async () => {
    const result =
      await teacherPortalService.getDashboard(user);

    expect(result.upcomingExams).toHaveLength(1);

    expect(result.upcomingExams[0]).toMatchObject({
      id: examId.toString(),
      name: 'Final Examination',
      course: 'Backend Development',
      status: 'SCHEDULED',
    });

    expect(
      result.upcomingExams[0]?.description
    ).toContain('02 Jan 2027');

    expect(
      result.upcomingExams[0]?.description
    ).toContain('02:00');

    expect(
      result.upcomingExams[0]?.description
    ).toContain('IST');
  });

  // Test 5
  it('should handle empty dashboard data', async () => {
    mocks.getDashboardData.mockResolvedValue({
      courses: [],
      subjects: [],
      upcomingExams: [],

      totalCourses: 0,
      totalSubjects: 0,
      totalStudents: 0,
      totalExams: 0,
      scheduledExams: 0,
      totalResults: 0,

      totalAttendance: 0,
      attendedRecords: 0,
      passedResults: 0,
    });

    const result =
      await teacherPortalService.getDashboard(user);

    expect(result.statistics).toEqual({
      totalCourses: 0,
      totalSubjects: 0,
      totalStudents: 0,
      totalExams: 0,
      scheduledExams: 0,
      totalResults: 0,
      attendancePercentage: null,
      passPercentage: null,
    });

    expect(result.courses).toEqual([]);
    expect(result.upcomingExams).toEqual([]);
  });

  // Test 6
  it('should return zero percent when no students attended or passed', async () => {
    mocks.getDashboardData.mockResolvedValue({
      ...createDashboardData(),
      attendedRecords: 0,
      passedResults: 0,
    });

    const result =
      await teacherPortalService.getDashboard(user);

    expect(
      result.statistics.attendancePercentage
    ).toBe(0);

    expect(
      result.statistics.passPercentage
    ).toBe(0);
  });

  // Test 7
  it('should return 100 percent for full attendance and pass rate', async () => {
    mocks.getDashboardData.mockResolvedValue({
      ...createDashboardData(),
      attendedRecords: 4,
      passedResults: 3,
    });

    const result =
      await teacherPortalService.getDashboard(user);

    expect(
      result.statistics.attendancePercentage
    ).toBe(100);

    expect(
      result.statistics.passPercentage
    ).toBe(100);
  });

  // Test 8
  it('should round percentages to two decimal places', async () => {
    mocks.getDashboardData.mockResolvedValue({
      ...createDashboardData(),
      totalAttendance: 3,
      attendedRecords: 2,
      totalResults: 3,
      passedResults: 1,
    });

    const result =
      await teacherPortalService.getDashboard(user);

    expect(
      result.statistics.attendancePercentage
    ).toBe(66.67);

    expect(
      result.statistics.passPercentage
    ).toBe(33.33);
  });

  // Test 9
  it('should reject missing or inactive teacher profiles', async () => {
    mocks.getTeacherByUserId.mockRejectedValue(
      new ApiError(
        403,
        'Active teacher profile required'
      )
    );

    await expect(
      teacherPortalService.getDashboard(user)
    ).rejects.toMatchObject({
      statusCode: 403,
      message: 'Active teacher profile required',
    });

    expect(
      mocks.getDashboardData
    ).not.toHaveBeenCalled();
  });

  // Test 10
  it('should propagate repository errors', async () => {
    mocks.getDashboardData.mockRejectedValue(
      new Error('Database failure')
    );

    await expect(
      teacherPortalService.getDashboard(user)
    ).rejects.toThrow('Database failure');
  });
});