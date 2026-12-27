import {
  Users,
  GraduationCap,
  BookOpen,
  Library,
  ClipboardList,
  CalendarCheck,
  RefreshCw,
} from 'lucide-react';

import { useAuthStore } from '../../../stores';

import { Button } from '../../../components/ui';

import { PageHeader } from '../../../components/common/PageHeader';

import { ErrorState } from '../../../components/common/ErrorState';

import { useAdminDashboard } from '../hooks/useAdminDashboard';

import DashboardStatCard from '../components/DashboardStatCard';
import EnrollmentChart from '../components/EnrollmentChart';
import StudentDistributionChart from '../components/StudentDistributionChart';
import AttendanceChart from '../components/AttendanceChart';
import ExamPerformanceChart from '../components/ExamPerformanceChart';
import RecentStudents from '../components/RecentStudents';
import UpcomingExams from '../components/UpcomingExams';
import RecentActivities from '../components/RecentActivities';
import QuickActions from '../components/QuickActions';
import DashboardSkeleton from '../components/DashboardSkeleton';

import { env } from '../../../config/env';

export default function AdminDashboardPage() {
  const user = useAuthStore(
    (state) => state.user
  );

  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
    dataUpdatedAt,
  } = useAdminDashboard();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description={`Welcome back, ${user?.name ?? 'Administrator'}.`}
        actions={
          <Button
            variant="outline"
            loading={isFetching}
            onClick={() => {
              void refetch();
            }}
          >
            {!isFetching && (
              <RefreshCw size={16} />
            )}

            Refresh
          </Button>
        }
      />

      {env.IS_DEVELOPMENT && env.ENABLE_MOCK_AUTH && (
  <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
    Development dashboard — synthetic data only.
  </p>
)}

      {isLoading ? (
        <DashboardSkeleton />
      ) : !data ? (
        <ErrorState
          title="Unable to load dashboard"
          message="Dashboard information is unavailable."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <>
          {isError && (
            <p role="alert" className="text-sm text-danger">
              Refresh failed. Previously loaded data is displayed.
            </p>
          )}

          {/* Summary statistics */}
          <section
            aria-label="Dashboard statistics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            <DashboardStatCard
              title="Total Students"
              value={data.summary.totalStudents}
              icon={Users}
              description="Registered students"
            />

            <DashboardStatCard
              title="Total Teachers"
              value={data.summary.totalTeachers}
              icon={GraduationCap}
              description="Registered teachers"
            />

            <DashboardStatCard
              title="Total Courses"
              value={data.summary.totalCourses}
              icon={BookOpen}
              description="Available courses"
            />

            <DashboardStatCard
              title="Total Subjects"
              value={data.summary.totalSubjects}
              icon={Library}
              description="Academic subjects"
            />

            <DashboardStatCard
              title="Active Enrollments"
              value={data.summary.activeEnrollments}
              icon={ClipboardList}
              description="Current enrollments"
            />

            <DashboardStatCard
    title="Attendance Rate"
    value={
      data.summary.attendanceRate === null
        ? 'N/A'
        : `${data.summary.attendanceRate}%`
    }
    icon={CalendarCheck}
    description="Overall recorded attendance"
  />
          </section>

          {/* Dashboard charts */}
          <section
            aria-label="Academic analytics"
            className="grid gap-6 xl:grid-cols-2"
          >
            <EnrollmentChart
              data={data.monthlyEnrollments}
            />

            <StudentDistributionChart
              data={data.studentDistribution}
            />

            <AttendanceChart
              data={data.attendance}
            />

            <ExamPerformanceChart
              data={data.examPerformance}
            />
          </section>

          {/* Recent student records */}
          <RecentStudents
            data={data.recentStudents}
          />

          {/* Upcoming exams and activities */}
          <section
            aria-label="Upcoming exams and recent activities"
            className="grid gap-6 xl:grid-cols-2"
          >
            <UpcomingExams
              data={data.upcomingExams}
            />

            <RecentActivities
              data={data.recentActivities}
            />
          </section>

          {/* Quick actions */}
          <QuickActions />

          <p className="text-right text-xs text-muted">
            Last refreshed:{' '}
            {new Date(dataUpdatedAt).toLocaleString(
              'en-IN',
              { timeZone: 'Asia/Kolkata' }
            )}
          </p>
        </>
      )}
    </div>
  );
}