import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  title = 'No records found',
  description = 'There is no data to display.',
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
      <Inbox className="size-12 text-muted" />

      <h3 className="text-lg font-semibold">
        {title}
      </h3>

      <p className="text-sm text-muted">
        {description}
      </p>

      {action}
    </div>
  );
}