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
  GraduationCap,
  Printer,
} from 'lucide-react';

import {
  Button,
  Badge,
  Card,
  CardContent,
} from '../../../components/ui';

import type { StudentReportCard } from
  '../types/result.types';

interface Props {
  report: StudentReportCard;
}

export default function ReportCard({
  report,
}: Props) {
  const chartData = report.items.map(
    (item, index) => ({
      name: `Exam ${index + 1}`,
      percentage: item.percentage,
    })
  );

  const summary = [
    {
      label: 'Total Marks',
      value: report.totalMarks,
    },
    {
      label: 'Obtained Marks',
      value: report.marksObtained,
    },
    {
      label: 'Percentage',
      value: report.percentage === null
        ? 'N/A'
        : `${report.percentage}%`,
    },
    {
      label: 'Recorded Result Status',
      value: report.status,
    },
  ];

  return (
    <Card>
      <CardContent className="space-y-6">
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

              <p>{report.studentName}</p>

              <p className="text-sm text-muted">
                {report.rollNumber}
              </p>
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

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {summary.map((item) => (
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

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Student examination results
            </caption>

            <thead>
              <tr className="border-b text-left">
                {[
                  'Exam',
                  'Subject',
                  'Marks',
                  'Percentage',
                  'Grade',
                  'Result',
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="p-3"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {report.items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b"
                >
                  <td className="p-3">
                    {item.examName}
                  </td>

                  <td className="p-3">
                    {item.subjectName}
                  </td>

                  <td className="p-3">
                    {item.marksObtained}
                    {' / '}
                    {item.totalMarks}
                  </td>

                  <td className="p-3">
                    {item.percentage}%
                  </td>

                  <td className="p-3">
                    {item.grade}
                  </td>

                  <td className="p-3">
                    <Badge variant={
                      item.status === 'PASS'
                        ? 'success'
                        : 'danger'
                    }>
                      {item.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {report.items.length === 0 && (
            <p className="p-6 text-center text-muted">
              No results recorded.
            </p>
          )}
        </div>

        {chartData.length > 0 && (
          <div className="min-w-0">
            <h3 className="mb-4 font-semibold">
              Exam-wise Performance
            </h3>

            <div className="h-72 w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={chartData}>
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
          </div>
        )}

        <p className="text-sm text-muted">
          This report includes recorded examinations
          only. It is not a certified final transcript.
        </p>
      </CardContent>
    </Card>
  );
}