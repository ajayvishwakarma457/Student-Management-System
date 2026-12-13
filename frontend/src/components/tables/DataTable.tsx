import type { ReactNode } from 'react';

import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../common/EmptyState';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: readonly TableColumn<T>[];
  data: readonly T[];
  getRowId: (row: T) => string;
  loading?: boolean;
  emptyMessage?: string;
  caption?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowId,
  loading = false,
  emptyMessage = 'No records found',
  caption = 'Data table',
}: DataTableProps<T>) {
  return (
    <div
      aria-busy={loading}
      className="overflow-x-auto rounded-card border bg-surface"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          {caption}
        </caption>

        <thead className="border-b bg-background">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="whitespace-nowrap px-4 py-3 font-semibold"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {loading ? (
            Array.from({ length: 5 }, (_, index) => (
              <tr key={index}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="p-4"
                  >
                    <Skeleton className="h-5 w-full" />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState title={emptyMessage} />
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={getRowId(row)}
                className="border-b last:border-b-0 hover:bg-background"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-4 py-3 ${column.className ?? ''}`}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}