import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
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
  studentPortalService,
} from '../../../src/modules/student-portal/student-portal.service.js';

const mocks = vi.hoisted(() => ({
  getStudentByUserId: vi.fn(),
  findEligibleCourseIds: vi.fn(),
  findCourses: vi.fn(),
  findSubjects: vi.fn(),
  findAttendanceSummary: vi.fn(),
  findExams: vi.fn(),
  findReportCard: vi.fn(),
  findDashboardExamSubjects: vi.fn(),
}));

vi.mock(
  '../../../src/utils/resource-ownership.js',
  () => ({
    getStudentByUserId:
      mocks.getStudentByUserId,
  })
);

vi.mock(
  '../../../src/modules/student-portal/student-portal.repository.js',
  () => ({
    studentPortalRepository: {
      findEligibleCourseIds:
        mocks.findEligibleCourseIds,

      findCourses:
        mocks.findCourses,

      findSubjects:
        mocks.findSubjects,

      findAttendanceSummary:
        mocks.findAttendanceSummary,

      findExams:
        mocks.findExams,

      findReportCard:
        mocks.findReportCard,

      findDashboardExamSubjects:
        mocks.findDashboardExamSubjects,
    },
  })
);

const studentId = new Types.ObjectId();
const userId = new Types.ObjectId();
const courseId = new Types.ObjectId();
const subjectId = new Types.ObjectId();
const examId = new Types.ObjectId();

const user: AuthUser = {
  id: userId.toString(),
  name: 'Rahul Sharma',
  email: 'rahul@example.com',
  role: UserRole.STUDENT,
};

const student = {
  _id: studentId,
  firstName: 'Rahul Kumar',
  lastName: 'Sharma',
  status: 'ACTIVE',
};

function pagination(
  total: number,
  limit = 10
) {
  return {
    page: 1,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasNextPage: total > limit,
    hasPreviousPage: false,
  };
}

const course = {
  _id: courseId,
  courseCode: 'CRS001',
  name: 'Backend Development',
  description: 'Learn Node.js and TypeScript',
  status: 'ACTIVE',
};

describe('Student Dashboard Service', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.getStudentByUserId
      .mockResolvedValue(student);

    mocks.findEligibleCourseIds
      .mockResolvedValue([courseId]);

    mocks.findCourses.mockResolvedValue({
      courses: [course],
      pagination: pagination(1),
    });

    mocks.findSubjects.mockResolvedValue({
      subjects: [
        {
          _id: subjectId,
          name: 'Node.js Fundamentals',
        },
      ],
      pagination: pagination(1, 1),
    });

    mocks.findAttendanceSummary
      .mockResolvedValue({
        total: 1,
        present: 1,
        absent: 0,
        late: 0,
        attendancePercentage: 100,
      });

    mocks.findExams.mockResolvedValue({
      exams: [],
      pagination: pagination(0),
    });

    mocks.findDashboardExamSubjects
      .mockResolvedValue([]);

    mocks.findReportCard.mockResolvedValue({
      results: [],
      summary: {
        totalExams: 0,
        passed: 0,
        failed: 0,
        percentage: null,
      },
    });
  });

  it('returns the correct dashboard response', async () => {
    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(dashboard).toEqual({
      studentId: studentId.toString(),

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

      courses: [
        {
          id: courseId.toString(),
          name: 'Backend Development',
          description:
            'Learn Node.js and TypeScript',
          details: 'CRS001',
          status: 'ACTIVE',
        },
      ],

      exams: [],

      performance: [],
    });
  });

  it('uses the authenticated student identity', async () => {
    await studentPortalService.getDashboard(
      user
    );

    expect(
      mocks.getStudentByUserId
    ).toHaveBeenCalledWith(user);

    expect(
      mocks.findEligibleCourseIds
    ).toHaveBeenCalledWith(studentId);

    expect(
      mocks.findAttendanceSummary
    ).toHaveBeenCalledWith(studentId, {});

    expect(
      mocks.findReportCard
    ).toHaveBeenCalledWith(studentId, {});

    expect(
      mocks.findCourses
    ).toHaveBeenCalledWith(
      [courseId],
      expect.any(Object)
    );

    expect(
      mocks.findSubjects
    ).toHaveBeenCalledWith(
      [courseId],
      expect.any(Object)
    );

    expect(
      mocks.findExams
    ).toHaveBeenCalledWith(
      studentId,
      expect.any(Object)
    );
  });

  it('uses pagination totals instead of preview lengths', async () => {
    mocks.findCourses.mockResolvedValue({
      courses: [course],
      pagination: pagination(25),
    });

    mocks.findSubjects.mockResolvedValue({
      subjects: [],
      pagination: pagination(40, 1),
    });

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(
      dashboard.statistics.totalCourses
    ).toBe(25);

    expect(
      dashboard.statistics.totalSubjects
    ).toBe(40);

    expect(dashboard.courses).toHaveLength(1);
  });

  it('handles students without academic records', async () => {
    mocks.findEligibleCourseIds
      .mockResolvedValue([]);

    mocks.findCourses.mockResolvedValue({
      courses: [],
      pagination: pagination(0),
    });

    mocks.findSubjects.mockResolvedValue({
      subjects: [],
      pagination: pagination(0, 1),
    });

    mocks.findAttendanceSummary
      .mockResolvedValue({
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        attendancePercentage: null,
      });

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(dashboard.statistics).toEqual({
      totalCourses: 0,
      totalSubjects: 0,
      totalAttendance: 0,
      attendancePercentage: null,
      upcomingExams: 0,
      totalResults: 0,
      passedExams: 0,
      failedExams: 0,
      overallPercentage: null,
    });

    expect(dashboard.courses).toEqual([]);
    expect(dashboard.exams).toEqual([]);
    expect(dashboard.performance).toEqual([]);
  });

  it('preserves a genuine zero attendance percentage', async () => {
    mocks.findAttendanceSummary
      .mockResolvedValue({
        total: 2,
        present: 0,
        absent: 2,
        late: 0,
        attendancePercentage: 0,
      });

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(
      dashboard.statistics.attendancePercentage
    ).toBe(0);
  });

  it('retrieves upcoming exams and maps subject names', async () => {
    mocks.findExams.mockResolvedValue({
      exams: [
        {
          _id: examId,
          subjectId,
          name: 'Final Examination',
          examDate: new Date(
            '2030-01-10T04:30:00.000Z'
          ),
          totalMarks: 100,
          passingMarks: 40,
        },
      ],
      pagination: pagination(1),
    });

    mocks.findDashboardExamSubjects
      .mockResolvedValue([
        {
          _id: subjectId,
          name: 'Node.js Fundamentals',
        },
      ]);

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(
      mocks.findExams
    ).toHaveBeenCalledWith(
      studentId,
      {
        page: 1,
        limit: 10,
        fromDate: expect.any(Date),
        sortBy: 'examDate',
        sortOrder: 'asc',
      }
    );

    expect(
      dashboard.statistics.upcomingExams
    ).toBe(1);

    expect(dashboard.exams[0]).toEqual({
      id: examId.toString(),

      name: 'Final Examination',

      description: 'Node.js Fundamentals',

      details: expect.stringContaining('IST'),

      status: 'SCHEDULED',
    });
  });

  it('returns result statistics and performance percentages', async () => {
    mocks.findReportCard.mockResolvedValue({
      results: [
        {
          obtainedMarks: 80,
          exam: {
            name: 'Exam 1',
            totalMarks: 100,
          },
        },
        {
          obtainedMarks: 10,
          exam: {
            name: 'Exam 2',
            totalMarks: 50,
          },
        },
      ],
      summary: {
        totalExams: 2,
        passed: 1,
        failed: 1,
        percentage: 60,
      },
    });

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(
      dashboard.statistics.totalResults
    ).toBe(2);

    expect(
      dashboard.statistics.passedExams
    ).toBe(1);

    expect(
      dashboard.statistics.failedExams
    ).toBe(1);

    expect(
      dashboard.statistics.overallPercentage
    ).toBe(60);

    expect(dashboard.performance).toEqual([
      {
        name: 'Exam 1',
        percentage: 80,
      },
      {
        name: 'Exam 2',
        percentage: 20,
      },
    ]);
  });

  it('limits performance preview to the latest 10 results', async () => {
    const results = Array.from(
      { length: 15 },
      (_, index) => ({
        obtainedMarks: 80,
        exam: {
          name: `Exam ${index + 1}`,
          totalMarks: 100,
        },
      })
    );

    mocks.findReportCard.mockResolvedValue({
      results,
      summary: {
        totalExams: 15,
        passed: 15,
        failed: 0,
        percentage: 80,
      },
    });

    const dashboard =
      await studentPortalService.getDashboard(
        user
      );

    expect(
      dashboard.statistics.totalResults
    ).toBe(15);

    expect(
      dashboard.performance
    ).toHaveLength(10);

    expect(
      dashboard.performance[0]?.name
    ).toBe('Exam 6');

    expect(
      dashboard.performance[9]?.name
    ).toBe('Exam 15');
  });

  it('rejects requests when active student validation fails', async () => {
    mocks.getStudentByUserId.mockRejectedValue(
      new ApiError(
        403,
        'Active student profile required'
      )
    );

    await expect(
      studentPortalService.getDashboard(user)
    ).rejects.toMatchObject({
      statusCode: 403,
    });

    expect(
      mocks.findEligibleCourseIds
    ).not.toHaveBeenCalled();

    expect(
      mocks.findReportCard
    ).not.toHaveBeenCalled();
  });

  it('propagates repository errors', async () => {
    mocks.findCourses.mockRejectedValue(
      new Error('Database unavailable')
    );

    await expect(
      studentPortalService.getDashboard(user)
    ).rejects.toThrow('Database unavailable');
  });
});