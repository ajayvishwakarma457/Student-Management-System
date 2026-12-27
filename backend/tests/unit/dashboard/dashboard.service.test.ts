
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  dashboardService,
} from '../../../src/modules/dashboard/dashboard.service.js';

import {
  dashboardRepository,
} from '../../../src/modules/dashboard/dashboard.repository.js';

import {
  StudentStatus,
} from '../../../src/modules/students/student.types.js';

// Mock the complete repository.
// These tests do not need MongoDB.
vi.mock(
  '../../../src/modules/dashboard/dashboard.repository.js',
  () => ({
    dashboardRepository: {
      getSummaryCounts: vi.fn(),
      getMonthlyEnrollments: vi.fn(),
      getStudentDistribution: vi.fn(),
      getAttendanceOverview: vi.fn(),
      getExamPerformance: vi.fn(),
      getRecentStudents: vi.fn(),
      getUpcomingExams: vi.fn(),
      getRecentActivities: vi.fn(),
    },
  })
);

const repository = vi.mocked(dashboardRepository);

const NOW = new Date(
  '2026-12-27T10:00:00.000Z'
);

describe('Dashboard Service', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    repository.getSummaryCounts.mockResolvedValue({
      totalStudents: 100,
      totalTeachers: 10,
      totalCourses: 5,
      totalSubjects: 20,
      activeEnrollments: 80,
    });

    repository.getMonthlyEnrollments.mockResolvedValue([
      {
        month: '2026-01',
        enrollments: 10,
      },
      {
        month: '2026-12',
        enrollments: 20,
      },
    ]);

    repository.getStudentDistribution.mockResolvedValue([
      {
        name: 'Computer Science',
        value: 80,
      },
    ]);

    repository.getAttendanceOverview.mockResolvedValue({
      present: 90,
      absent: 7,
      late: 3,
    });

    repository.getExamPerformance.mockResolvedValue([
      {
        subject: 'Mathematics',
        passed: 40,
        failed: 10,
      },
    ]);

    repository.getRecentStudents.mockResolvedValue([
      {
        id: 'ST001',
        name: 'Test Student',
        course: 'Computer Science',
        status: StudentStatus.ACTIVE,
        registeredAt: '2026-12-20',
      },
    ]);

    repository.getUpcomingExams.mockResolvedValue([
      {
        id: 'EX001',
        name: 'Final Examination',
        subject: 'Mathematics',
        date: '2027-01-15',
      },
    ]);

    repository.getRecentActivities.mockResolvedValue([
      {
        id: 'ACT001',
        action: 'STUDENT_CREATED',
        resourceType: 'STUDENT',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
    ]);
  });

  // 1. Summary statistics
  it('should return dashboard summary statistics', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary).toEqual({
      totalStudents: 100,
      totalTeachers: 10,
      totalCourses: 5,
      totalSubjects: 20,
      activeEnrollments: 80,
      attendanceRate: 93,
    });
  });

  // 2. Complete response structure
  it('should return all dashboard sections', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result).toHaveProperty('summary');
    expect(result).toHaveProperty('monthlyEnrollments');
    expect(result).toHaveProperty('studentDistribution');
    expect(result).toHaveProperty('attendance');
    expect(result).toHaveProperty('examPerformance');
    expect(result).toHaveProperty('recentStudents');
    expect(result).toHaveProperty('upcomingExams');
    expect(result).toHaveProperty('recentActivities');
  });

  // 3. Attendance calculation
  it('should include late attendance in attendance rate', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.attendanceRate).toBe(93);
  });

  // 4. Attendance rounding
  it('should round attendance rate to two decimal places', async () => {
    repository.getAttendanceOverview.mockResolvedValue({
      present: 2,
      absent: 1,
      late: 0,
    });

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.attendanceRate).toBe(66.67);
  });

  // 5. No attendance data
  it('should return null when attendance records do not exist', async () => {
    repository.getAttendanceOverview.mockResolvedValue({
      present: 0,
      absent: 0,
      late: 0,
    });

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.attendanceRate).toBeNull();
  });

  // 6. Zero attendance rate
  it('should return zero when all students are absent', async () => {
    repository.getAttendanceOverview.mockResolvedValue({
      present: 0,
      absent: 10,
      late: 0,
    });

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.attendanceRate).toBe(0);
  });

  // 7. Full attendance rate
  it('should return 100 when all records are present or late', async () => {
    repository.getAttendanceOverview.mockResolvedValue({
      present: 8,
      absent: 0,
      late: 2,
    });

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.attendanceRate).toBe(100);
  });

  // 8. Monthly enrollment period
  it('should return exactly 12 months', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.monthlyEnrollments).toHaveLength(12);

    expect(result.monthlyEnrollments[0]?.month)
      .toBe('2026-01');

    expect(result.monthlyEnrollments[11]?.month)
      .toBe('2026-12');
  });

  // 9. Missing monthly enrollment data
  it('should fill missing months with zero enrollments', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.monthlyEnrollments).toContainEqual({
      month: '2026-02',
      enrollments: 0,
    });
  });

  // 10. Actual monthly enrollment values
  it('should preserve existing monthly enrollment counts', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.monthlyEnrollments).toContainEqual({
      month: '2026-12',
      enrollments: 20,
    });
  });

  // 11. Year boundary
  it('should handle months crossing calendar years', async () => {
    const date = new Date(
      '2027-01-10T10:00:00.000Z'
    );

    const result =
      await dashboardService.getAdminDashboard(date);

    expect(result.monthlyEnrollments[0]?.month)
      .toBe('2026-02');

    expect(result.monthlyEnrollments[11]?.month)
      .toBe('2027-01');
  });

  // 12. Institutional timezone boundary
  it('should use Asia/Kolkata for monthly boundaries', async () => {
    const date = new Date(
      '2026-12-31T20:00:00.000Z'
    );

    const result =
      await dashboardService.getAdminDashboard(date);

    expect(result.monthlyEnrollments[11]?.month)
      .toBe('2027-01');

    expect(repository.getMonthlyEnrollments)
      .toHaveBeenCalledWith(
        new Date('2026-01-31T18:30:00.000Z'),
        date
      );
  });

  // 13. Student distribution
  it('should return student distribution', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.studentDistribution).toEqual([
      {
        name: 'Computer Science',
        value: 80,
      },
    ]);
  });

  // 14. Examination performance
  it('should return exam performance', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.examPerformance).toEqual([
      {
        subject: 'Mathematics',
        passed: 40,
        failed: 10,
      },
    ]);
  });

  // 15. Recent students
  it('should return recent students', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.recentStudents).toHaveLength(1);

    expect(repository.getRecentStudents)
      .toHaveBeenCalledWith(5);
  });

  // 16. Upcoming examinations
  it('should return upcoming examinations', async () => {
    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.upcomingExams).toHaveLength(1);

    expect(repository.getUpcomingExams)
      .toHaveBeenCalledWith(NOW, 5);
  });

  // 17. Audit activity formatting
  it.each([
    ['STUDENT_CREATED', 'Student created'],
    ['STUDENT_UPDATED', 'Student updated'],
    ['STUDENT_DELETED', 'Student deleted'],
    ['UNKNOWN_ACTION', 'Student activity'],
  ])('should format audit action %s', async (action, title) => {
    repository.getRecentActivities.mockResolvedValue([
      {
        id: 'ACT001',
        action,
        resourceType: 'STUDENT',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
    ]);

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.recentActivities[0]).toMatchObject({
      id: 'ACT001',
      title,
      type: 'STUDENT',
    });
  });

  // 18. Empty dashboard data
  it('should handle empty database results', async () => {
    repository.getSummaryCounts.mockResolvedValue({
      totalStudents: 0,
      totalTeachers: 0,
      totalCourses: 0,
      totalSubjects: 0,
      activeEnrollments: 0,
    });

    repository.getAttendanceOverview.mockResolvedValue({
      present: 0,
      absent: 0,
      late: 0,
    });

    repository.getMonthlyEnrollments.mockResolvedValue([]);
    repository.getStudentDistribution.mockResolvedValue([]);
    repository.getExamPerformance.mockResolvedValue([]);
    repository.getRecentStudents.mockResolvedValue([]);
    repository.getUpcomingExams.mockResolvedValue([]);
    repository.getRecentActivities.mockResolvedValue([]);

    const result =
      await dashboardService.getAdminDashboard(NOW);

    expect(result.summary.totalStudents).toBe(0);
    expect(result.summary.attendanceRate).toBeNull();
    expect(result.studentDistribution).toEqual([]);
    expect(result.examPerformance).toEqual([]);
    expect(result.recentStudents).toEqual([]);
    expect(result.upcomingExams).toEqual([]);
    expect(result.recentActivities).toEqual([]);
    expect(result.monthlyEnrollments).toHaveLength(12);

    expect(
      result.monthlyEnrollments.every(
        (item) => item.enrollments === 0
      )
    ).toBe(true);
  });

  // 19. Database failure propagation
  it('should propagate repository errors', async () => {
    repository.getSummaryCounts.mockRejectedValue(
      new Error('Database unavailable')
    );

    await expect(
      dashboardService.getAdminDashboard(NOW)
    ).rejects.toThrow('Database unavailable');
  });

  // 20. Every repository method is invoked
  it('should execute all eight repository methods', async () => {
    await dashboardService.getAdminDashboard(NOW);

    expect(repository.getSummaryCounts)
      .toHaveBeenCalledTimes(1);

    expect(repository.getMonthlyEnrollments)
      .toHaveBeenCalledTimes(1);

    expect(repository.getStudentDistribution)
      .toHaveBeenCalledTimes(1);

    expect(repository.getAttendanceOverview)
      .toHaveBeenCalledTimes(1);

    expect(repository.getExamPerformance)
      .toHaveBeenCalledTimes(1);

    expect(repository.getRecentStudents)
      .toHaveBeenCalledTimes(1);

    expect(repository.getUpcomingExams)
      .toHaveBeenCalledTimes(1);

    expect(repository.getRecentActivities)
      .toHaveBeenCalledTimes(1);
  });
});
