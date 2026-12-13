import {
  UserPlus,
  BookOpen,
  FileText,
  ClipboardCheck,
} from 'lucide-react';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import { EmptyState } from '../../../components/common/EmptyState';

import type {
  RecentActivity,
} from '../types/dashboard.types';

const activityIcons = {
  STUDENT: UserPlus,
  COURSE: BookOpen,
  EXAM: FileText,
  ENROLLMENT: ClipboardCheck,
};

interface RecentActivitiesProps {
  data: RecentActivity[];
}

export default function RecentActivities({
  data,
}: RecentActivitiesProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activities</CardTitle>
      </CardHeader>

      <CardContent className="space-y-5">
        {data.length === 0 && (
          <EmptyState title="No recent activities" />
        )}

        {data.map((activity) => {
          const Icon = activityIcons[activity.type];

          return (
            <div
              key={activity.id}
              className="flex gap-3"
            >
              <div className="h-fit rounded-full bg-primary-100 p-2.5 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                <Icon size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {activity.title}
                </p>

                <p className="mt-1 text-sm text-muted">
                  {activity.description}
                </p>

                <time
                  dateTime={activity.createdAt}
                  className="mt-1 block text-xs text-muted"
                >
                  {new Date(
                    activity.createdAt
                  ).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}
                </time>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}