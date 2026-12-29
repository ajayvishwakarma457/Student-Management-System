import {
  GraduationCap,
  Printer,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import {
  Badge,
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import { useStudentReportCardData } from
  '../hooks/useStudentPortal';

import type {
  StudentReportCardRecord,
} from '../types/student-portal.types';

function calculatePercentage(
  obtainedMarks: number,
  totalMarks: number
): number | null {
  return totalMarks > 0
    ? Number(
        ((obtainedMarks / totalMarks) * 100)
          .toFixed(2)
      )
    : null;
}

const dateFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }
);

const columns: TableColumn<StudentReportCardRecord>[] = [
  {
    key: 'exam',
    header: 'Examination',
    render: row => row.exam.name,
  },
  {
    key: 'subject',
    header: 'Subject',
    render: row => row.subject.name,
  },
  {
    key: 'examDate',
    header: 'Exam Date (IST)',
    render: row => {
      const date = new Date(row.exam.examDate);

      return Number.isNaN(date.getTime())
        ? '—'
        : dateFormatter.format(date);
    },
  },
  {
    key: 'marks',
    header: 'Marks',
    render: row =>
      `${row.obtainedMarks}/${row.exam.totalMarks}`,
  },
  {
    key: 'percentage',
    header: 'Percentage',
    render: row => {
      const percentage = calculatePercentage(
        row.obtainedMarks,
        row.exam.totalMarks
      );

      return percentage === null
        ? 'N/A'
        : `${percentage.toFixed(2)}%`;
    },
  },
  {
    key: 'grade',
    header: 'Grade',
    render: row => row.grade,
  },
  {
    key: 'status',
    header: 'Status',
    render: row => (
      <Badge
        variant={
          row.status === 'PASS'
            ? 'success'
            : 'danger'
        }
      >
        {row.status}
      </Badge>
    ),
  },
  {
    key: 'remarks',
    header: 'Remarks',
    render: row => row.remarks || '—',
  },
];

export default function StudentReportCardView() {
  const query = useStudentReportCardData();

  if (query.isPending) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load report card"
        message={query.error?.message}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const { student, reportCard } = query.data;

  const { results, summary } = reportCard;

  const summaryItems = [
    {
      label: 'Total Subjects',
      value: summary.totalSubjects,
    },
    {
      label: 'Total Exams',
      value: summary.totalExams,
    },
    {
      label: 'Total Marks',
      value: summary.totalMarks,
    },
    {
      label: 'Obtained Marks',
      value: summary.obtainedMarks,
    },
    {
      label: 'Percentage',
      value:
        summary.percentage === null
          ? 'N/A'
          : `${summary.percentage.toFixed(2)}%`,
    },
    {
      label: 'Passed Exams',
      value: summary.passed,
    },
    {
      label: 'Failed Exams',
      value: summary.failed,
    },
  ];

  const chartData = results.map(result => ({
    name: result.exam.name,

    percentage: calculatePercentage(
      result.obtainedMarks,
      result.exam.totalMarks
    ),
  }));

  return (
    <Card>
      <CardContent className="space-y-6">

        {/* Student Information */}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <GraduationCap
              size={40}
              className="text-primary-600"
            />

            <div>
              <h2 className="text-xl font-bold">
                Student Report Card
              </h2>

              <p>
                {student.firstName} {student.lastName}
              </p>

              <p className="text-sm text-muted">
                {student.studentCode}
              </p>

              <Badge
                variant={
                  student.status === 'ACTIVE'
                    ? 'success'
                    : 'default'
                }
              >
                {student.status}
              </Badge>
            </div>
          </div>

          <Button
            variant="outline"
            className="print:hidden"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Print Report
          </Button>
        </div>

        {/* Summary */}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {summaryItems.map(item => (
            <div
              key={item.label}
              className="rounded-card border p-4"
            >
              <p className="text-sm text-muted">
                {item.label}
              </p>

              <p className="mt-2 text-xl font-bold">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Examination Results */}

        <DataTable
          columns={columns}
          data={results}
          getRowId={row => row._id}
          caption="Student Report Card"
          emptyMessage="No examination results recorded."
        />

        {/* Performance Chart */}

        {chartData.length > 0 && (
          <div className="min-w-0">

            <h3 className="mb-4 font-semibold">
              Exam-wise Performance
            </h3>

            <div className="h-72 min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={chartData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--app-border)"
                  />

                  <XAxis
                    dataKey="name"
                    fontSize={11}
                  />

                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                  />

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

          </div>
        )}

        <p className="text-sm text-muted">
          This report includes recorded examinations only.
          It is not a certified final transcript.
        </p>

      </CardContent>
    </Card>
  );
}