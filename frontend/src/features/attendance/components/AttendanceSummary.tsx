import {
  Users,
  CheckCircle,
  XCircle,
  Clock,
  ShieldCheck,
  Percent,
} from 'lucide-react';

import {
  Card,
  CardContent,
} from '../../../components/ui';

import type {
  AttendanceStatistics,
} from '../types/attendance.types';

interface Props {
  statistics: AttendanceStatistics;
}

export default function AttendanceSummary({
  statistics,
}: Props) {
  const items = [
    {
      label: 'Total Students',
      value: statistics.total,
      icon: Users,
      color: 'text-primary-600',
    },
    {
      label: 'Present',
      value: statistics.present,
      icon: CheckCircle,
      color: 'text-success',
    },
    {
      label: 'Absent',
      value: statistics.absent,
      icon: XCircle,
      color: 'text-danger',
    },
    {
      label: 'Late',
      value: statistics.late,
      icon: Clock,
      color: 'text-warning',
    },
    {
      label: 'Excused',
      value: statistics.excused,
      icon: ShieldCheck,
      color: 'text-info',
    },
    {
      label: 'Attendance Rate',
      value: statistics.percentage === null
        ? 'N/A'
        : `${statistics.percentage}%`,
      icon: Percent,
      color: 'text-primary-600',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.label}>
              <CardContent className="space-y-3">
                <Icon
                  size={22}
                  className={item.color}
                />

                <p className="text-sm text-muted">
                  {item.label}
                </p>

                <p className="text-2xl font-bold">
                  {item.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-sm text-muted">
        Marked: {statistics.marked}
        {' / '}
        {statistics.total}
        {' — '}
        Unmarked: {statistics.unmarked}
      </p>
    </div>
  );
}