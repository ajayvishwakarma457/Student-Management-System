import type { LucideIcon } from 'lucide-react';

import {
  Card,
  CardContent,
} from '../../../components/ui';

interface DashboardStatCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  description?: string;
}

export default function DashboardStatCard({
  title,
  value,
  icon: Icon,
  description,
}: DashboardStatCardProps) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted">
            {title}
          </p>

          <div className="rounded-lg bg-primary-100 p-2.5 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
            <Icon
              size={20}
              aria-hidden="true"
            />
          </div>
        </div>

        <p className="text-3xl font-bold tabular-nums">
          {typeof value === 'number'
            ? value.toLocaleString('en-IN')
            : value}
        </p>

        {description && (
          <p className="text-xs text-muted">
            {description}
          </p>
        )}
      </CardContent>
    </Card>
  );
}