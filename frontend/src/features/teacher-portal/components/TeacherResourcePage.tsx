import { useState } from 'react';

import {
  Badge,
  Card,
  CardContent,
} from '../../../components/ui';

import { PageHeader } from
  '../../../components/common/PageHeader';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import { Pagination } from
  '../../../components/tables/Pagination';

import { useTeacherResources } from
  '../hooks/useTeacherPortal';

import type {
  TeacherResource,
  TeacherResourceRow,
} from '../types/teacher-portal.types';

interface Props {
  resource: TeacherResource;
  title: string;
  description: string;
}

function getStatusVariant(status: string) {
  if (
    [
      'ACTIVE',
      'PRESENT',
      'COMPLETED',
      'PASS',
    ].includes(status)
  ) {
    return 'success' as const;
  }

  if (
    [
      'ABSENT',
      'FAIL',
      'CANCELLED',
    ].includes(status)
  ) {
    return 'danger' as const;
  }

  if (
    [
      'LATE',
      'ONGOING',
    ].includes(status)
  ) {
    return 'warning' as const;
  }

  return 'default' as const;
}

export default function TeacherResourcePage({
  resource,
  title,
  description,
}: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const query = useTeacherResources(resource);

  const columns: TableColumn<TeacherResourceRow>[] = [
    {
      key: 'name',

      header:
        resource === 'courses'
          ? 'Course Name'
          : resource === 'exams'
            ? 'Exam Name'
            : 'Student Name',

      render: (row) => (
        <span className="font-medium">
          {row.name}
        </span>
      ),
    },
    {
      key: 'course',

      header:
        resource === 'courses'
          ? 'Course Code'
          : resource === 'attendance'
            ? 'Subject'
            : resource === 'results'
              ? 'Examination'
              : 'Course',

      render: (row) => row.course,
    },
    {
      key: 'description',
      header: 'Details',

      render: (row) => (
        <span className="text-muted">
          {row.description}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',

      render: (row) => (
        <Badge
          variant={getStatusVariant(row.status)}
        >
          {row.status}
        </Badge>
      ),
    },
  ];

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title={`Unable to load ${resource}`}

        message={
          query.error?.message ??
          'Resource unavailable.'
        }

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const statuses = [
    ...new Set(
      query.data.map((row) => row.status)
    ),
  ];

  const filtered = query.data.filter((row) => {
    const matchesSearch =
      `${row.name} ${row.course} ${row.description}`
        .toLowerCase()
        .includes(search.trim().toLowerCase());

    return (
      matchesSearch &&
      (status === 'ALL' || row.status === status)
    );
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / limit)
  );

  const currentPage = Math.min(page, totalPages);

  const start = (currentPage - 1) * limit;

  const visibleRows = filtered.slice(
    start,
    start + limit
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
      />

      <p className="text-sm text-muted">
        Development preview — assigned resources only.
      </p>

      <Card>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              aria-label="Search resources"
              className="rounded-input border bg-surface px-3 py-2"
              placeholder={`Search ${resource}...`}
              value={search}

              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

            <select
              aria-label="Filter by status"
              className="rounded-input border bg-surface px-3 py-2"
              value={status}

              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">
                All Statuses
              </option>

              {statuses.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            columns={columns}
            data={visibleRows}
            getRowId={(row) => row.id}
            caption={title}
            emptyMessage="No assigned records found."
          />

          <Pagination
            page={currentPage}
            limit={limit}
            total={filtered.length}
            onPageChange={setPage}

            onLimitChange={(value) => {
              setLimit(value);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}