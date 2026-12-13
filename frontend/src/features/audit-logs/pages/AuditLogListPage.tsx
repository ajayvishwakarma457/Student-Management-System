import { useState } from 'react';

import {
  ClipboardList,
  CheckCircle,
  AlertCircle,
  ShieldAlert,
  Eye,
  RefreshCw,
} from 'lucide-react';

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

import {
  useAuditLogs,
  useAuditLogStatistics,
} from '../hooks/useAuditLogs';

import AuditLogDetails from
  '../components/AuditLogDetails';

import type {
  AuditEvent,
  AuditLog,
  AuditLogFilters,
  AuditSeverity,
  AuditOutcome,
} from '../types/audit-log.types';

const EVENTS: AuditEvent[] = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'SESSION_EXPIRED',
  'ACCESS_DENIED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_DELETED',
  'ROLE_CHANGED',
  'PASSWORD_CHANGED',
  'ACCOUNT_DISABLED',
  'RESOURCE_CREATED',
  'RESOURCE_UPDATED',
  'RESOURCE_DELETED',
];

const INITIAL_FILTERS: AuditLogFilters = {
  search: '',
  severity: 'ALL',
  outcome: 'ALL',
  event: 'ALL',
  startDate: '',
  endDate: '',
  page: 1,
  limit: 10,
};

export default function AuditLogListPage() {
  const [filters, setFilters] =
    useState<AuditLogFilters>(INITIAL_FILTERS);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const query = useAuditLogs(filters);

  const statistics = useAuditLogStatistics();

  function updateFilter<
    K extends keyof AuditLogFilters
  >(
    key: K,
    value: AuditLogFilters[K]
  ) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
      page: 1,
    }));
  }

  function refresh() {
    void query.refetch();
    void statistics.refetch();
  }

  const cards = [
    {
      label: 'Total Events',
      value: statistics.data?.totalEvents,
      icon: ClipboardList,
      color: 'text-primary-600',
    },
    {
      label: 'Successful Events',
      value: statistics.data?.successfulEvents,
      icon: CheckCircle,
      color: 'text-success',
    },
    {
      label: 'Failed Events',
      value: statistics.data?.failedEvents,
      icon: AlertCircle,
      color: 'text-warning',
    },
    {
      label: 'Critical Events',
      value: statistics.data?.criticalEvents,
      icon: ShieldAlert,
      color: 'text-danger',
    },
  ];

  const columns: TableColumn<AuditLog>[] = [
    {
      key: 'event',
      header: 'Event',

      render: (row) => (
        <span className="font-medium">
          {row.event}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',

      render: (row) => (
        <div>
          <p>{row.actorName}</p>

          <p className="text-xs text-muted">
            {row.actorRole}
          </p>
        </div>
      ),
    },
    {
      key: 'resource',
      header: 'Resource',
      render: (row) => row.resource,
    },
    {
      key: 'severity',
      header: 'Severity',

      render: (row) => (
        <Badge variant={
          row.severity === 'CRITICAL'
            ? 'danger'
            : row.severity === 'WARNING'
              ? 'warning'
              : 'info'
        }>
          {row.severity}
        </Badge>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',

      render: (row) => (
        <Badge variant={
          row.outcome === 'SUCCESS'
            ? 'success'
            : 'danger'
        }>
          {row.outcome}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Timestamp (IST)',

      render: (row) =>
        new Date(row.createdAt).toLocaleString(
          'en-IN',
          { timeZone: 'Asia/Kolkata' }
        ),
    },
    {
      key: 'actions',
      header: 'Actions',

      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`View event ${row.id}`}
          onClick={() => setSelectedId(row.id)}
        >
          <Eye size={17} />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Audit Logs"
        description="Monitor security and administrative activities."

        actions={
          <Button
            variant="outline"
            onClick={refresh}
            disabled={
              query.isFetching ||
              statistics.isFetching
            }
          >
            <RefreshCw size={16} />
            Refresh
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development preview — synthetic audit events only.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.label}>
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted">
                    {item.label}
                  </p>

                  <Icon
                    size={22}
                    className={item.color}
                  />
                </div>

                <p className="mt-3 text-3xl font-bold">
                  {item.value ?? '—'}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {statistics.isError && (
        <ErrorState
          title="Unable to load statistics"
          message={statistics.error.message}
          onRetry={() => {
            void statistics.refetch();
          }}
        />
      )}

      <Card>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Input
              aria-label="Search audit logs"
              placeholder="Search audit logs..."
              value={filters.search}
              onChange={(event) =>
                updateFilter(
                  'search',
                  event.target.value
                )
              }
            />

            <Select
              aria-label="Filter severity"
              value={filters.severity}
              options={[
                {
                  label: 'All Severities',
                  value: 'ALL',
                },
                { label: 'Info', value: 'INFO' },
                { label: 'Warning', value: 'WARNING' },
                { label: 'Critical', value: 'CRITICAL' },
              ]}
              onChange={(event) =>
                updateFilter(
                  'severity',
                  event.target.value as AuditSeverity | 'ALL'
                )
              }
            />

            <Select
              aria-label="Filter outcome"
              value={filters.outcome}
              options={[
                {
                  label: 'All Outcomes',
                  value: 'ALL',
                },
                {
                  label: 'Success',
                  value: 'SUCCESS',
                },
                {
                  label: 'Failure',
                  value: 'FAILURE',
                },
              ]}
              onChange={(event) =>
                updateFilter(
                  'outcome',
                  event.target.value as AuditOutcome | 'ALL'
                )
              }
            />

            <Select
              aria-label="Filter event"
              value={filters.event}
              options={[
                {
                  label: 'All Events',
                  value: 'ALL',
                },
                ...EVENTS.map((event) => ({
                  label: event,
                  value: event,
                })),
              ]}
              onChange={(event) =>
                updateFilter(
                  'event',
                  event.target.value as AuditEvent | 'ALL'
                )
              }
            />

            <div>
              <label
                htmlFor="audit-start-date"
                className="mb-1 block text-sm text-muted"
              >
                Start Date
              </label>

              <Input
                id="audit-start-date"
                type="date"
                value={filters.startDate}
                max={filters.endDate || undefined}
                onChange={(event) =>
                  updateFilter(
                    'startDate',
                    event.target.value
                  )
                }
              />
            </div>

            <div>
              <label
                htmlFor="audit-end-date"
                className="mb-1 block text-sm text-muted"
              >
                End Date
              </label>

              <Input
                id="audit-end-date"
                type="date"
                value={filters.endDate}
                min={filters.startDate || undefined}
                onChange={(event) =>
                  updateFilter(
                    'endDate',
                    event.target.value
                  )
                }
              />
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setFilters(INITIAL_FILTERS)
            }
          >
            Reset Filters
          </Button>

          {query.isError ? (
            <ErrorState
              title="Unable to load audit logs"
              message={query.error.message}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={query.data?.items ?? []}
                getRowId={(row) => row.id}
                loading={query.isLoading}
                caption="Security audit logs"
                emptyMessage="No audit events found."
              />

              {query.data && (
                <Pagination
                  page={query.data.pagination.page}
                  limit={query.data.pagination.limit}
                  total={query.data.pagination.total}

                  onPageChange={(page) =>
                    setFilters((previous) => ({
                      ...previous,
                      page,
                    }))
                  }

                  onLimitChange={(limit) =>
                    updateFilter('limit', limit)
                  }
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AuditLogDetails
        id={selectedId ?? ''}
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null);
          }
        }}
      />
    </div>
  );
}