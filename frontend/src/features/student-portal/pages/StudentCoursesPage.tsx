import { useState } from 'react';

import {
  Badge,
  Button,
  Card,
  CardContent,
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

import { useDebounce } from
  '../../../hooks/useDebounce';

import { useStudentCourses } from
  '../hooks/useStudentPortal';

import type {
  StudentCourse,
  StudentCoursesQueryParams,
} from '../types/student-portal.types';

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

const columns: TableColumn<StudentCourse>[] = [
  {
    key: 'courseCode',
    header: 'Course Code',
    render: (row) => (
      <span className="font-medium">
        {row.courseCode}
      </span>
    ),
  },
  {
    key: 'name',
    header: 'Course Name',
    render: (row) => row.name,
  },
  {
    key: 'description',
    header: 'Description',
    render: (row) => row.description || '—',
  },
  {
    key: 'durationInMonths',
    header: 'Duration',
    render: (row) => `${row.durationInMonths} months`,
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge
        variant={
          row.status === 'ACTIVE'
            ? 'success'
            : 'default'
        }
      >
        {row.status}
      </Badge>
    ),
  },
];

export default function StudentCoursesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] =
    useState<StatusFilter>('ALL');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const debouncedSearch = useDebounce(
    search.trim(),
    300
  );

  const searchPending =
    search.trim() !== debouncedSearch;

  const params: StudentCoursesQueryParams = {
    page,
    limit,

    ...(debouncedSearch
      ? { search: debouncedSearch }
      : {}),

    ...(status !== 'ALL'
      ? { status }
      : {}),

    sortBy: 'createdAt',
    sortOrder: 'desc',
  };

  const query = useStudentCourses(params);

  const courses = query.data?.courses ?? [];
  const pagination = query.data?.pagination;

  const loading =
    searchPending || query.isPending;

  const outOfRange =
    pagination !== undefined &&
    page > Math.max(1, pagination.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Courses"
        description="View your enrolled courses."
      />

      <Card>
        <CardContent className="space-y-4">

          {/* Search and filters */}

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className="rounded-input border bg-surface px-3 py-2"
              placeholder="Search courses..."
              aria-label="Search courses"
              maxLength={100}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

            <select
              className="rounded-input border bg-surface px-3 py-2"
              aria-label="Filter status"
              value={status}
              onChange={(event) => {
                setStatus(
                  event.target.value as StatusFilter
                );
                setPage(1);
              }}
            >
              <option value="ALL">
                All Statuses
              </option>

              <option value="ACTIVE">
                Active
              </option>

              <option value="INACTIVE">
                Inactive
              </option>
            </select>
          </div>

          {/* Error and table states */}

          {query.isError && !searchPending ? (
            <ErrorState
              title="Unable to load courses"
              message={query.error?.message}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={loading ? [] : courses}
                getRowId={(row) => row._id}
                loading={loading}
                caption="My Courses"
                emptyMessage="No courses found."
              />

              {/* Server-side pagination */}

              {!loading && pagination && (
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