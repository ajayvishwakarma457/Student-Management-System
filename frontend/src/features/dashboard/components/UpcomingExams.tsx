import { CalendarDays } from 'lucide-react';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import { EmptyState } from '../../../components/common/EmptyState';

import type {
  UpcomingExam,
} from '../types/dashboard.types';

interface UpcomingExamsProps {
  data: UpcomingExam[];
}

export default function UpcomingExams({
  data,
}: UpcomingExamsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming Exams</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {data.length === 0 && (
          <EmptyState title="No upcoming exams" />
        )}

        {data.map((exam) => (
          <div
            key={exam.id}
            className="flex items-center gap-4 border-b pb-4 last:border-0 last:pb-0"
          >
            <div className="rounded-lg bg-primary-100 p-3 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              <CalendarDays size={22} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {exam.name}
              </p>

              <p className="text-sm text-muted">
                {exam.subject}
              </p>
            </div>

            <time
              dateTime={exam.date}
              className="text-xs text-muted"
            >
              {exam.date}
            </time>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}