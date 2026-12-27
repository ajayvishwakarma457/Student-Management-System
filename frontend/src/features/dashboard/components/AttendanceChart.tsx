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
  AttendanceOverview,
} from '../types/dashboard.types';

interface AttendanceChartProps {
  data: AttendanceOverview;
}

import { EmptyState } from '../../../components/common/EmptyState';

export default function AttendanceChart({
  data,
}: AttendanceChartProps) {


    const totalAttendance =
  data.present + data.absent + data.late;

if (totalAttendance === 0) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Overview</CardTitle>
      </CardHeader>

      <CardContent>
        <EmptyState
          title="No attendance records"
          description="Attendance information will appear once attendance is recorded."
        />
      </CardContent>
    </Card>
  );
}


  const chartData = [
    {
      name: 'Present',
      value: data.present,
      color: '#16a34a',
    },
    {
      name: 'Absent',
      value: data.absent,
      color: '#dc2626',
    },
    {
      name: 'Late',
      value: data.late,
      color: '#d97706',
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Overview</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={85}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.color}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={{
                  background: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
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