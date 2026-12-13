import {
  BookOpen,
  Library,
  CalendarCheck,
  FileText,
  ChartBar,
  ClipboardCheck,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
} from '../../../components/ui';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import { useStudentDashboard } from
  '../hooks/useStudentPortal';

export default function StudentDashboardPage() {
  const query = useStudentDashboard();

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load student dashboard"
        message={query.error?.message}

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
      label: 'Enrolled Courses',
      value: stats.totalCourses,
      icon: BookOpen,
    },
    {
      label: 'Total Subjects',
      value: stats.totalSubjects,
      icon: Library,
    },
    {
      label: 'Attendance',

      value:
        stats.attendancePercentage === null
          ? 'N/A'
          : `${stats.attendancePercentage}%`,

      icon: CalendarCheck,
    },
    {
      label: 'Scheduled Exams',
      value: stats.upcomingExams,
      icon: FileText,
    },
    {
      label: 'Passed Exams',
      value: stats.passedExams,
      icon: ClipboardCheck,
    },
    {
      label: 'Overall Percentage',

      value:
        stats.overallPercentage === null
          ? 'N/A'
          : `${stats.overallPercentage}%`,

      icon: ChartBar,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${dashboard.studentName}`}
        description="View your academic progress."
      />

      <p className="text-sm text-muted">
        Development preview — synthetic data only.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
                    size={22}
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

      <Card>
        <CardHeader>
          <CardTitle>
            Academic Performance
          </CardTitle>
        </CardHeader>

        <CardContent>
          {dashboard.performance.length === 0 ? (
            <p className="text-muted">
              No examination results available.
            </p>
          ) : (
            <div className="h-72 min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={dashboard.performance}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--app-border)"
                  />

                  <XAxis dataKey="name" />

                  <YAxis domain={[0, 100]} />

                  <Tooltip
                    contentStyle={{
                      background: 'var(--app-surface)',
                      color: 'var(--app-foreground)',
                    }}
                  />

                  <Bar
                    dataKey="percentage"
                    name="Percentage"
                    fill="#2563eb"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>My Enrollments</CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            {dashboard.courses.length === 0 && (
              <p className="text-muted">
                No enrollments available.
              </p>
            )}

            {dashboard.courses.map((course) => (
              <div
                key={course.id}
                className="flex items-center gap-3 rounded-card border p-4"
              >
                <BookOpen
                  className="text-primary-600"
                />

                <div className="flex-1">
                  <p className="font-medium">
                    {course.name}
                  </p>

                  <p className="text-sm text-muted">
                    {course.details}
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
            {dashboard.exams.length === 0 && (
              <p className="text-muted">
                No scheduled examinations.
              </p>
            )}

            {dashboard.exams.map((exam) => (
              <div
                key={exam.id}
                className="rounded-card border p-4"
              >
                <p className="font-medium">
                  {exam.name}
                </p>

                <p className="text-sm text-muted">
                  {exam.description}
                </p>

                <p className="text-sm text-muted">
                  {exam.details}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}