
import { dashboardRepository } from './dashboard.repository.js';

import type {
  AdminDashboardData,
  AttendanceOverview,
  DashboardActivityType,
  MonthlyEnrollment,
  RecentActivity,
} from './dashboard.types.js';

const MONTHS_TO_DISPLAY = 12;
const RECENT_RECORDS_LIMIT = 5;

// Asia/Kolkata UTC offset
const IST_OFFSET_MS = 330 * 60 * 1000;

// Dashboard activity labels
const ACTIVITY_LABELS: Record<DashboardActivityType, string> = {
  STUDENT: 'Student',
  COURSE: 'Course',
  EXAM: 'Exam',
  ENROLLMENT: 'Enrollment',
};

// Calculate rolling 12-month period
function getMonthlyEnrollmentPeriod(now: Date) {
  const localDate = new Date(
    now.getTime() + IST_OFFSET_MS
  );

  const year = localDate.getUTCFullYear();
  const month = localDate.getUTCMonth();

  const firstMonth = new Date(
    Date.UTC(
      year,
      month - (MONTHS_TO_DISPLAY - 1),
      1
    )
  );

  const fromDate = new Date(
    firstMonth.getTime() - IST_OFFSET_MS
  );

  return {
    year,
    month,
    fromDate,
    toDate: now,
  };
}

// Fill missing enrollment months with zero values
function normalizeMonthlyEnrollments(
  records: MonthlyEnrollment[],
  year: number,
  month: number
): MonthlyEnrollment[] {
  const enrollmentMap = new Map(
    records.map((record) => [
      record.month,
      record.enrollments,
    ])
  );

  const monthlyEnrollments: MonthlyEnrollment[] = [];

  for (let index = 0; index < MONTHS_TO_DISPLAY; index++) {
    const date = new Date(
      Date.UTC(
        year,
        month - (MONTHS_TO_DISPLAY - 1) + index,
        1
      )
    );

    const monthKey = date
      .toISOString()
      .slice(0, 7);

    monthlyEnrollments.push({
      month: monthKey,
      enrollments: enrollmentMap.get(monthKey) ?? 0,
    });
  }

  return monthlyEnrollments;
}

// Calculate overall attendance percentage
function calculateAttendanceRate(
  attendance: AttendanceOverview
): number | null {
  const { present, absent, late } = attendance;

  const total = present + absent + late;

  if (total === 0) {
    return null;
  }

  const percentage =
    ((present + late) / total) * 100;

  return Number(percentage.toFixed(2));
}

// Format audit activity for dashboard display
function formatActivity(
  activity: Awaited<
    ReturnType<
      typeof dashboardRepository.getRecentActivities
    >
  >[number]
): RecentActivity {
  const label = ACTIVITY_LABELS[
    activity.resourceType
  ];

  let title: string;
  let description: string;

  switch (activity.action) {
    case `${activity.resourceType}_CREATED`:
      title = `${label} created`;
      description =
        `A new ${label.toLowerCase()} record was created.`;
      break;

    case `${activity.resourceType}_UPDATED`:
      title = `${label} updated`;
      description =
        `A ${label.toLowerCase()} record was updated.`;
      break;

    case `${activity.resourceType}_DELETED`:
      title = `${label} deleted`;
      description =
        `A ${label.toLowerCase()} record was deleted.`;
      break;

    default:
      title = `${label} activity`;
      description =
        `A ${label.toLowerCase()} operation was completed successfully.`;
  }

  return {
    id: activity.id,
    title,
    description,
    createdAt: activity.createdAt,
    type: activity.resourceType,
  };
}

export const dashboardService = {
  // Retrieve complete Admin Dashboard data
  async getAdminDashboard(
    now: Date = new Date()
  ): Promise<AdminDashboardData> {
    const period =
      getMonthlyEnrollmentPeriod(now);

    const [
      summaryCounts,
      monthlyEnrollmentRecords,
      studentDistribution,
      attendance,
      examPerformance,
      recentStudents,
      upcomingExams,
      auditRecords,
    ] = await Promise.all([
      dashboardRepository.getSummaryCounts(),

      dashboardRepository.getMonthlyEnrollments(
        period.fromDate,
        period.toDate
      ),

      dashboardRepository.getStudentDistribution(),

      dashboardRepository.getAttendanceOverview(),

      dashboardRepository.getExamPerformance(),

      dashboardRepository.getRecentStudents(
        RECENT_RECORDS_LIMIT
      ),

      dashboardRepository.getUpcomingExams(
        now,
        RECENT_RECORDS_LIMIT
      ),

      dashboardRepository.getRecentActivities(
        RECENT_RECORDS_LIMIT
      ),
    ]);

    const attendanceRate =
      calculateAttendanceRate(attendance);

    const monthlyEnrollments =
      normalizeMonthlyEnrollments(
        monthlyEnrollmentRecords,
        period.year,
        period.month
      );

    const recentActivities =
      auditRecords.map(formatActivity);

    return {
      summary: {
        ...summaryCounts,
        attendanceRate,
      },

      monthlyEnrollments,
      studentDistribution,
      attendance,
      examPerformance,
      recentStudents,
      upcomingExams,
      recentActivities,
    };
  },
};
