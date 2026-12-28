import { useState } from 'react';

import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from '../../../components/ui';

import { PageHeader } from '../../../components/common/PageHeader';
import { ErrorState } from '../../../components/common/ErrorState';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import { Pagination } from '../../../components/tables/Pagination';

import { useStudentExams } from '../hooks/useStudentPortal';

import type {
  StudentExam,
  StudentExamsQueryParams,
} from '../types/student-portal.types';

type Filters = {
  search: string;
  fromDate: string;
  toDate: string;
  sortOrder: 'asc' | 'desc';
};

const initialFilters: Filters = {
  search: '',
  fromDate: '',
  toDate: '',
  sortOrder: 'desc',
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata',
});

const columns: TableColumn<StudentExam>[] = [
  {
    key: 'name',
    header: 'Examination',
    render: row => (
      <span className="font-medium">{row.name}</span>
    ),
  },
  {
    key: 'examDate',
    header: 'Exam Date & Time (IST)',
    render: row => {
      const date = new Date(row.examDate);

      return Number.isNaN(date.getTime())
        ? '—'
        : dateFormatter.format(date);
    },
  },
  {
    key: 'totalMarks',
    header: 'Total Marks',
    render: row => row.totalMarks,
  },
  {
    key: 'passingMarks',
    header: 'Passing Marks',
    render: row => row.passingMarks,
  },
];

export default function StudentExamsPage() {
  const [draft, setDraft] =
    useState<Filters>(initialFilters);

  const [filters, setFilters] =
    useState<Filters>(initialFilters);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const invalidRange = Boolean(
    draft.fromDate &&
    draft.toDate &&
    draft.fromDate > draft.toDate
  );

  const params: StudentExamsQueryParams = {
    page,
    limit,

    ...(filters.search.trim()
      ? { search: filters.search.trim() }
      : {}),

    ...(filters.fromDate
      ? {
          fromDate: `${filters.fromDate}T00:00:00.000+05:30`,
        }
      : {}),

    ...(filters.toDate
      ? {
          toDate: `${filters.toDate}T23:59:59.999+05:30`,
        }
      : {}),

    sortBy: 'examDate',
    sortOrder: filters.sortOrder,
  };

  const query = useStudentExams(params);

  const pagination = query.data?.pagination;

  const outOfRange =
    pagination !== undefined &&
    page > Math.max(1, pagination.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Examinations"
        description="View your eligible examinations."
      />

      <Card>
        <CardContent className="space-y-4">
          <form
            className="space-y-3"
            onSubmit={event => {
              event.preventDefault();

              if (!invalidRange) {
                setFilters({ ...draft });
                setPage(1);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

              <label className="space-y-1 text-sm">
                <span>Search examinations</span>

                <Input
                  value={draft.search}
                  maxLength={100}
                  placeholder="Search examinations..."
                  onChange={event =>
                    setDraft(previous => ({
                      ...previous,
                      search: event.target.value,
                    }))
                  }
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>From date</span>

                <Input
                  type="date"
                  value={draft.fromDate}
                  onChange={event =>
                    setDraft(previous => ({
                      ...previous,
                      fromDate: event.target.value,
                    }))
                  }
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>To date</span>

                <Input
                  type="date"
                  value={draft.toDate}
                  invalid={invalidRange}
                  aria-describedby={
                    invalidRange
                      ? 'exam-date-error'
                      : undefined
                  }
                  onChange={event =>
                    setDraft(previous => ({
                      ...previous,
                      toDate: event.target.value,
                    }))
                  }
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>Sort by exam date</span>

                <Select
                  value={draft.sortOrder}
                  options={[
                    {
                      value: 'desc',
                      label: 'Newest first',
                    },
                    {
                      value: 'asc',
                      label: 'Oldest first',
                    },
                  ]}
                  onChange={event =>
                    setDraft(previous => ({
                      ...previous,
                      sortOrder:
                        event.target.value === 'asc'
                          ? 'asc'
                          : 'desc',
                    }))
                  }
                />
              </label>
            </div>

            {invalidRange && (
              <p
                id="exam-date-error"
                role="alert"
                className="text-sm text-danger"
              >
                From date cannot be later than to date.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={invalidRange}
              >
                Apply filters
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setDraft(initialFilters);
                  setFilters(initialFilters);
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            </div>
          </form>

          {query.isError ? (
            <ErrorState
              title="Unable to load examinations"
              message={query.error?.message}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={query.data?.exams ?? []}
                getRowId={row => row._id}
                loading={query.isPending}
                caption="My Examinations"
                emptyMessage="No examinations found."
              />

              {!query.isPending && pagination && (
                outOfRange ? (
                  <Button
                    variant="outline"
                    onClick={() => setPage(1)}
                  >
                    Back to first page
                  </Button>
                ) : (
                  <Pagination
                    page={pagination.page}
                    limit={pagination.limit}
                    total={pagination.total}
                    onPageChange={setPage}
                    onLimitChange={value => {
                      setLimit(value);
                      setPage(1);
                    }}
                  />
                )
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}