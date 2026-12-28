
import { useState } from 'react';

import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from '../../../components/ui';

import { PageHeader } from
  '../../../components/common/PageHeader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import { Pagination } from
  '../../../components/tables/Pagination';

import { useStudentAttendance } from
  '../hooks/useStudentPortal';

import type {
  StudentAttendanceRecord,
  StudentAttendanceStatus,
  StudentAttendanceQueryParams,
} from '../types/student-portal.types';

type Filters = {
  status: 'ALL' | StudentAttendanceStatus;
  fromDate: string;
  toDate: string;
};

const initialFilters: Filters = {
  status: 'ALL',
  fromDate: '',
  toDate: '',
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const columns: TableColumn<StudentAttendanceRecord>[] = [
  {
    key: 'date',
    header: 'Date',
    render: (row) => {
      const date = new Date(row.date);

      return Number.isNaN(date.getTime())
        ? '—'
        : dateFormatter.format(date);
    },
  },
  {
    key: 'subjectCode',
    header: 'Subject Code',
    render: (row) => row.subjectId?.subjectCode ?? '—',
  },
  {
    key: 'subject',
    header: 'Subject',
    render: (row) =>
      row.subjectId?.name ?? 'Unavailable subject',
  },
  {
    key: 'course',
    header: 'Course',
    render: (row) =>
      row.subjectId?.courseId?.name ?? '—',
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge
        variant={
          row.status === 'PRESENT'
            ? 'success'
            : row.status === 'ABSENT'
              ? 'danger'
              : 'warning'
        }
      >
        {row.status}
      </Badge>
    ),
  },
  {
    key: 'remarks',
    header: 'Remarks',
    render: (row) => row.remarks || '—',
  },
];

export default function StudentAttendancePage() {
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

  const params: StudentAttendanceQueryParams = {
    page,
    limit,

    ...(filters.status !== 'ALL'
      ? { status: filters.status }
      : {}),

    ...(filters.fromDate
      ? { fromDate: filters.fromDate }
      : {}),

    ...(filters.toDate
      ? { toDate: filters.toDate }
      : {}),

    sortBy: 'date',
    sortOrder: 'desc',
  };

  const query = useStudentAttendance(params);

  const pagination = query.data?.pagination;

  const outOfRange =
    pagination !== undefined &&
    page > Math.max(1, pagination.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="View your personal attendance records."
      />

      <Card>
        <CardContent className="space-y-4">
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();

              if (!invalidRange) {
                setFilters({ ...draft });
                setPage(1);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-sm">
                <span>Status</span>

                <Select
                  value={draft.status}
                  options={[
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'PRESENT', label: 'Present' },
                    { value: 'ABSENT', label: 'Absent' },
                    { value: 'LATE', label: 'Late' },
                  ]}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      status: event.target.value as Filters['status'],
                    }))
                  }
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>From date</span>

                <Input
                  type="date"
                  value={draft.fromDate}
                  onChange={(event) =>
                    setDraft((previous) => ({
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
                      ? 'attendance-date-error'
                      : undefined
                  }
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      toDate: event.target.value,
                    }))
                  }
                />
              </label>
            </div>

            {invalidRange && (
              <p
                id="attendance-date-error"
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
              title="Unable to load attendance"
              message={query.error?.message}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={query.data?.attendance ?? []}
                getRowId={(row) => row._id}
                loading={query.isPending}
                caption="My Attendance"
                emptyMessage="No attendance records found."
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
                    onLimitChange={(value) => {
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
