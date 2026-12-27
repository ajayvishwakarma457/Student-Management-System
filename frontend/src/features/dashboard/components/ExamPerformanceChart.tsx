import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import type {
  ExamPerformance,
} from '../types/dashboard.types';

import { EmptyState } from '../../../components/common/EmptyState';

interface ExamPerformanceChartProps {
  data: ExamPerformance[];
}

export default function ExamPerformanceChart({
  data,
}: ExamPerformanceChartProps) {

  if (
  data.length === 0 ||
  data.every((item) => item.passed + item.failed === 0)
) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Exam Performance</CardTitle>
      </CardHeader>

      <CardContent>
        <EmptyState
          title="No exam results"
          description="Exam performance will appear once results are recorded."
        />
      </CardContent>
    </Card>
  );
}


  return (
    <Card>
      <CardHeader>
        <CardTitle>Exam Performance</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--app-border)"
              />

              <XAxis
                dataKey="subject"
                fontSize={10}
                stroke="var(--app-muted)"
                interval={0}
                angle={-20}
                textAnchor="end"
                height={65}
              />

              <YAxis
                allowDecimals={false}
                stroke="var(--app-muted)"
              />

              <Tooltip
                contentStyle={{
                  background: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              />

              <Legend />

              <Bar
                dataKey="passed"
                name="Passed"
                fill="#16a34a"
                radius={[4, 4, 0, 0]}
              />

              <Bar
                dataKey="failed"
                name="Failed"
                fill="#dc2626"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}