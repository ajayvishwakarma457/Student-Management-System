import {
  BookOpen,
  Library,
  Users,
  FileText,
  CalendarCheck,
  ChartBar,
  ClipboardCheck,
  Clock,
} from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
} from '../../../components/ui';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import { useTeacherDashboard } from
  '../hooks/useTeacherPortal';

export default function TeacherDashboardPage() {
  const query = useTeacherDashboard();

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load teacher dashboard"

        message={
          query.error?.message ??
          'Teacher dashboard unavailable.'
        }

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const dashboard = query.data;
  const stats = dashboard.statistics;

  const cards = [
    {
      label: 'Assigned Courses',
      value: stats.totalCourses,
      icon: BookOpen,
    },
    {
      label: 'Total Subjects',
      value: stats.totalSubjects,
      icon: Library,
    },
    {
      label: 'Total Students',
      value: stats.totalStudents,
      icon: Users,
    },
    {
      label: 'Total Exams',
      value: stats.totalExams,
      icon: FileText,
    },
    {
      label: 'Scheduled Exams',
      value: stats.scheduledExams,
      icon: Clock,
    },
    {
      label: 'Recorded Results',
      value: stats.totalResults,
      icon: ClipboardCheck,
    },
    {
      label: 'Attendance Rate',

      value:
        stats.attendancePercentage === null
          ? 'N/A'
          : `${stats.attendancePercentage}%`,

      icon: CalendarCheck,
    },
    {
      label: 'Pass Rate',

      value:
        stats.passPercentage === null
          ? 'N/A'
          : `${stats.passPercentage}%`,

      icon: ChartBar,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${dashboard.teacherName}`}
        description="Manage your assigned academic resources."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.label}>
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted">
                    {item.label}
                  </p>

                  <Icon
                    size={20}
                    className="text-primary-600"
                  />
                </div>

                <p className="mt-3 text-3xl font-bold">
                  {item.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              My Assigned Courses
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            {dashboard.courses.length === 0 && (
              <p className="text-muted">
                No courses assigned.
              </p>
            )}

            {dashboard.courses.map((course) => (
              <div
                key={course.id}
                className="flex items-center gap-4 rounded-card border p-4"
              >
                <BookOpen
                  size={24}
                  className="text-primary-600"
                />

                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {course.name}
                  </p>

                  <p className="text-sm text-muted">
                    {course.course}
                    {' · '}
                    {course.description}
                  </p>
                </div>

                <Badge variant={
                  course.status === 'ACTIVE'
                    ? 'success'
                    : 'default'
                }>
                  {course.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              Scheduled Examinations
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            {dashboard.upcomingExams.length === 0 && (
              <p className="text-muted">
                No scheduled examinations.
              </p>
            )}

            {dashboard.upcomingExams.map((exam) => (
              <div
                key={exam.id}
                className="flex items-center gap-4 rounded-card border p-4"
              >
                <FileText
                  size={24}
                  className="text-primary-600"
                />

                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {exam.name}
                  </p>

                  <p className="text-sm text-muted">
                    {exam.course}
                  </p>

                  <p className="text-sm text-muted">
                    {exam.description}
                  </p>
                </div>

                <Badge variant="info">
                  Scheduled
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}