import { useId } from 'react';

import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function Pagination({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const pageSizeId = useId();

  const totalPages = Math.max(
    1,
    Math.ceil(total / limit)
  );

  const currentPage = Math.min(
    Math.max(page, 1),
    totalPages
  );

  const start = total === 0
    ? 0
    : (currentPage - 1) * limit + 1;

  const end = Math.min(
    currentPage * limit,
    total
  );

  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-4 py-4"
    >
      <p className="text-sm text-muted">
        Showing {start}–{end} of {total} records
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          id={pageSizeId}
          name="rowsPerPage"
          aria-label="Rows per page"
          value={String(limit)}
          onChange={(event) =>
            onLimitChange(Number(event.target.value))
          }
          options={[10, 25, 50, 100].map((size) => ({
            label: `${size} rows`,
            value: String(size),
          }))}
          className="w-28"
        />

        <Button
          variant="outline"
          disabled={currentPage <= 1}
          aria-label="Previous page"
          onClick={() =>
            onPageChange(currentPage - 1)
          }
        >
          <ChevronLeft size={16} />
        </Button>

        <span className="text-sm">
          {currentPage} / {totalPages}
        </span>

        <Button
          variant="outline"
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          onClick={() =>
            onPageChange(currentPage + 1)
          }
        >
          <ChevronRight size={16} />
        </Button>
      </div>
    </nav>
  );
}