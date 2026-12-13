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
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import type {
  MonthlyEnrollment,
} from '../types/dashboard.types';

interface EnrollmentChartProps {
  data: MonthlyEnrollment[];
}

export default function EnrollmentChart({
  data,
}: EnrollmentChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Enrollments</CardTitle>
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
                dataKey="month"
                stroke="var(--app-muted)"
                fontSize={12}
              />

              <YAxis
                allowDecimals={false}
                stroke="var(--app-muted)"
                fontSize={12}
              />

              <Tooltip
                contentStyle={{
                  background: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-foreground)',
                }}
              />

              <Bar
                dataKey="enrollments"
                name="Enrollments"
                fill="#2563eb"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}