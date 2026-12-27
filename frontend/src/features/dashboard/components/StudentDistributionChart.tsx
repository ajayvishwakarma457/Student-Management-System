import {
  PieChart,
  Pie,
  Cell,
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
  StudentDistribution,
} from '../types/dashboard.types';

import { EmptyState } from '../../../components/common/EmptyState';

const COLORS = [
  '#2563eb',
  '#14b8a6',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
];

interface StudentDistributionChartProps {
  data: StudentDistribution[];
}

export default function StudentDistributionChart({
  data,
}: StudentDistributionChartProps) {

  if (data.length === 0 || data.every((item) => item.value === 0)) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Distribution</CardTitle>
      </CardHeader>

      <CardContent>
        <EmptyState
          title="No student distribution"
          description="No active enrollment records are available."
        />
      </CardContent>
    </Card>
  );
}


  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Distribution</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={3}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={COLORS[index % COLORS.length]}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={{
                  background: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-foreground)',
                }}
              />

              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}