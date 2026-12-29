import { useState } from 'react';

import {
  Badge,
  Button,
  Card,
  CardContent,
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

import { useStudentResults } from
  '../hooks/useStudentPortal';

import type {
  StudentResult,
  StudentResultGrade,
  StudentResultStatus,
  StudentResultsQueryParams,
} from '../types/student-portal.types';

type Filters = {
  grade: 'ALL' | StudentResultGrade;
  status: 'ALL' | StudentResultStatus;
  examId: string;
  sortBy: 'obtainedMarks' | 'createdAt';
  sortOrder: 'asc' | 'desc';
};

const initialFilters: Filters = {
  grade: 'ALL',
  status: 'ALL',
  examId: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const dateFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }
);

export default function StudentResultsView() {
  const [filters, setFilters] =
    useState<Filters>(initialFilters);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  function updateFilters(
    changes: Partial<Filters>
  ) {
    setFilters(previous => ({
      ...previous,
      ...changes,
    }));

    setPage(1);
  }

  const params: StudentResultsQueryParams = {
    page,
    limit,

    ...(filters.grade !== 'ALL'
      ? { grade: filters.grade }
      : {}),

    ...(filters.status !== 'ALL'
      ? { status: filters.status }
      : {}),

    ...(filters.examId
      ? { examId: filters.examId }
      : {}),

    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  };

  const query = useStudentResults(params);

  const pagination = query.data?.pagination;

  const outOfRange =
    pagination !== undefined &&
    page > Math.max(1, pagination.totalPages);

  const columns: TableColumn<StudentResult>[] = [
    {
      key: 'exam',
      header: 'Examination',
      render: row => {
        const exam = row.examId;

        return exam ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              updateFilters({ examId: exam._id })
            }
            title="Filter results by this examination"
          >
            {exam.name}
          </Button>
        ) : (
          'Unavailable examination'
        );
      },
    },
    {
      key: 'subject',
      header: 'Subject',
      render: row =>
        row.examId?.subjectId?.name ?? '—',
    },
    {
      key: 'course',
      header: 'Course',
      render: row =>
        row.examId?.subjectId?.courseId?.name ?? '—',
    },
    {
      key: 'examDate',
      header: 'Exam Date (IST)',
      render: row => {
        if (!row.examId?.examDate) {
          return '—';
        }

        const date = new Date(row.examId.examDate);

        return Number.isNaN(date.getTime())
          ? '—'
          : dateFormatter.format(date);
      },
    },
    {
      key: 'marks',
      header: 'Marks',
      render: row =>
        `${row.obtainedMarks}/${row.examId?.totalMarks ?? '—'}`,
    },
    {
      key: 'percentage',
      header: 'Percentage',
      render: row => {
        const total = row.examId?.totalMarks;

        return total && total > 0
          ? `${((row.obtainedMarks / total) * 100).toFixed(2)}%`
          : '—';
      },
    },
    {
      key: 'grade',
      header: 'Grade',
      render: row => (
        <Badge
          variant={
            row.status === 'PASS'
              ? 'success'
              : 'danger'
          }
        >
          {row.grade}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: row => (
        <Badge
          variant={
            row.status === 'PASS'
              ? 'success'
              : 'danger'
          }
        >
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: row => row.remarks || '—',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Results"
        description="View your examination results and academic performance."
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

            <label htmlFor="student-result-grade" className="space-y-1 text-sm">
              <span>Grade</span>

              <Select
                id="student-result-grade"
                name="grade"
                value={filters.grade}
                options={[
                  { value: 'ALL', label: 'All Grades' },
                  ...['A+', 'A', 'B', 'C', 'D', 'F'].map(
                    grade => ({
                      value: grade,
                      label: grade,
                    })
                  ),
                ]}
                onChange={event =>
                  updateFilters({
                    grade:
                      event.target.value as Filters['grade'],
                  })
                }
              />
            </label>

            <label htmlFor="student-result-status" className="space-y-1 text-sm">
              <span>Status</span>

              <Select
                id="student-result-status"
                name="status"
                value={filters.status}
                options={[
                  { value: 'ALL', label: 'All Statuses' },
                  { value: 'PASS', label: 'Pass' },
                  { value: 'FAIL', label: 'Fail' },
                ]}
                onChange={event =>
                  updateFilters({
                    status:
                      event.target.value as Filters['status'],
                  })
                }
              />
            </label>

            <label htmlFor="student-result-sort-by" className="space-y-1 text-sm">
              <span>Sort by</span>

              <Select
                id="student-result-sort-by"
                name="sortBy"
                value={filters.sortBy}
                options={[
                  {
                    value: 'createdAt',
                    label: 'Result Created Date',
                  },
                  {
                    value: 'obtainedMarks',
                    label: 'Obtained Marks',
                  },
                ]}
                onChange={event =>
                  updateFilters({
                    sortBy:
                      event.target.value as Filters['sortBy'],
                  })
                }
              />
            </label>

            <label htmlFor="student-result-sort-order" className="space-y-1 text-sm">
              <span>Sort order</span>

              <Select
                id="student-result-sort-order"
                name="sortOrder"
                value={filters.sortOrder}
                options={[
                  {
                    value: 'desc',
                    label: 'Descending',
                  },
                  {
                    value: 'asc',
                    label: 'Ascending',
                  },
                ]}
                onChange={event =>
                  updateFilters({
                    sortOrder:
                      event.target.value as Filters['sortOrder'],
                  })
                }
              />
            </label>

          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setFilters(initialFilters);
                setPage(1);
              }}
            >
              Clear filters
            </Button>

            {filters.examId && (
              <>
                <Badge variant="info">
                  Exam filter active
                </Badge>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    updateFilters({ examId: '' })
                  }
                >
                  Clear exam filter
                </Button>
              </>
            )}
          </div>

          {query.isError ? (
            <ErrorState
              title="Unable to load results"
              message={query.error?.message}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={query.data?.results ?? []}
                getRowId={row => row._id}
                loading={query.isPending}
                caption="My Results"
                emptyMessage="No examination results found."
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