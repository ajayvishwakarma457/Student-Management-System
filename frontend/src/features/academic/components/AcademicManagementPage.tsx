import { useState } from 'react';
import { useLocation } from 'react-router-dom';

import {
  Plus,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';

import {
  Badge,
  Button,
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

import AcademicForm from './AcademicForm';

import {
  useAcademicList,
  useAcademicParents,
  useAcademicDetails,
  useCreateAcademic,
  useUpdateAcademic,
  useUpdateAcademicStatus,
  useDeleteAcademic,
} from '../hooks/useAcademic';

import type {
  AcademicKind,
  AcademicRecord,
  AcademicFilters,
} from '../types/academic.types';

interface Props {
  kind: AcademicKind;
}

type View =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; id: string }
  | { type: 'details'; id: string };

export default function AcademicManagementPage({
  kind,
}: Props) {
  const entity =
    kind === 'courses' ? 'Course' : 'Subject';

  const location = useLocation();

  const [view, setView] = useState<View>(() => ({
    type: location.state?.openCreate === true
      ? 'create'
      : 'list',
  }));

  const [filters, setFilters] =
    useState<AcademicFilters>({
      search: '',
      status: 'ALL',
      page: 1,
      limit: 10,
    });

  const [confirmation, setConfirmation] =
    useState<{
      record: AcademicRecord;
      action: 'delete' | 'status';
    } | null>(null);

  const selectedId =
    'id' in view ? view.id : '';

  const listQuery = useAcademicList(kind, filters);
  const parentsQuery = useAcademicParents(kind);
  const detailsQuery = useAcademicDetails(
    kind,
    selectedId
  );

  const createMutation = useCreateAcademic(kind);
  const updateMutation = useUpdateAcademic(kind);
  const statusMutation = useUpdateAcademicStatus(kind);
  const deleteMutation = useDeleteAcademic(kind);

  const busy =
    createMutation.isPending ||
    updateMutation.isPending ||
    statusMutation.isPending ||
    deleteMutation.isPending;

  function goBack() {
    setView({ type: 'list' });
    setConfirmation(null);
  }

  function getParentId(record: AcademicRecord) {
    return 'teacherId' in record
      ? record.teacherId
      : record.courseId;
  }

  function getParentName(record: AcademicRecord) {
    return parentsQuery.data?.find(
      (option) => option.id === getParentId(record)
    )?.name ?? 'Unavailable';
  }

  async function confirmAction() {
    if (!confirmation || busy) return;

    try {
      if (confirmation.action === 'delete') {
        await deleteMutation.mutateAsync(
          confirmation.record.id
        );
      } else {
        await statusMutation.mutateAsync({
          id: confirmation.record.id,

          status:
            confirmation.record.status === 'ACTIVE'
              ? 'INACTIVE'
              : 'ACTIVE',
        });
      }

      setConfirmation(null);
    } catch {
      // Error notification handled by mutation hook.
    }
  }

  const columns: TableColumn<AcademicRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (record) => record.code,
    },
    {
      key: 'name',
      header: entity,
      render: (record) => record.name,
    },
    {
      key: 'parent',
      header: kind === 'courses'
        ? 'Teacher'
        : 'Course',

      render: getParentName,
    },
    {
      key: 'status',
      header: 'Status',

      render: (record) => (
        <Badge variant={
          record.status === 'ACTIVE'
            ? 'success'
            : 'danger'
        }>
          {record.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',

      render: (record) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            aria-label={`View ${entity}`}
            onClick={() => {
              setConfirmation(null);

              setView({
                type: 'details',
                id: record.id,
              });
            }}
          >
            <Eye size={16} />
          </Button>

          <Button
            variant="ghost"
            aria-label={`Edit ${entity}`}
            onClick={() => {
              setConfirmation(null);

              setView({
                type: 'edit',
                id: record.id,
              });
            }}
          >
            <Pencil size={16} />
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              setConfirmation({
                record,
                action: 'status',
              })
            }
          >
            {record.status === 'ACTIVE'
              ? 'Deactivate'
              : 'Activate'}
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            aria-label={`Delete ${entity}`}
            onClick={() =>
              setConfirmation({
                record,
                action: 'delete',
              })
            }
          >
            <Trash2
              size={16}
              className="text-danger"
            />
          </Button>
        </div>
      ),
    },
  ];

  if (kind === 'subjects') {
    columns.splice(3, 0, {
      key: 'credits',
      header: 'Credits',

      render: (record) =>
        'credits' in record ? record.credits : '-',
    });
  }

  if (
    parentsQuery.isLoading ||
    (selectedId && detailsQuery.isLoading)
  ) {
    return <PageLoader />;
  }

  if (
    parentsQuery.isError ||
    !parentsQuery.data
  ) {
    return (
      <ErrorState
        title="Related records unavailable"
        message="Unable to load teacher or course options."
        onRetry={() => {
          void parentsQuery.refetch();
        }}
      />
    );
  }

  if (
    selectedId &&
    (detailsQuery.isError || !detailsQuery.data)
  ) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={goBack}>
          Back
        </Button>

        <ErrorState
          title="Record unavailable"
          message="Unable to load record details."
          onRetry={() => {
            void detailsQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (view.type === 'create') {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Create ${entity}`}
          description={`Register a new ${entity.toLowerCase()}.`}
        />

        <AcademicForm
          key="create"
          kind={kind}
          options={parentsQuery.data}
          submitting={busy}

          onSubmit={async (values) => {
            const record =
              await createMutation.mutateAsync(values);

            setView({
              type: 'details',
              id: record.id,
            });
          }}

          onCancel={goBack}
        />
      </div>
    );
  }

  if (
    view.type === 'edit' &&
    detailsQuery.data
  ) {
    const record = detailsQuery.data;

    return (
      <div className="space-y-6">
        <PageHeader
          title={`Edit ${entity}`}
          description="Update academic information."
        />

        <AcademicForm
          key={record.id}
          kind={kind}
          options={parentsQuery.data}
          submitting={busy}

          defaultValues={{
            code: record.code,
            name: record.name,
            description: record.description,
            parentId: getParentId(record),

            credits: 'credits' in record
              ? record.credits
              : 3,
          }}

          onSubmit={async (values) => {
            await updateMutation.mutateAsync({
              id: record.id,
              input: values,
            });

            setView({
              type: 'details',
              id: record.id,
            });
          }}

          onCancel={goBack}
        />
      </div>
    );
  }

  if (
    view.type === 'details' &&
    detailsQuery.data
  ) {
    const record = detailsQuery.data;

    const fields = [
      ['Code', record.code],
      ['Name', record.name],
      [
        kind === 'courses' ? 'Teacher' : 'Course',
        getParentName(record),
      ],
      ['Description', record.description || '-'],
      ['Status', record.status],
      [
        'Created At',
        new Date(record.createdAt)
          .toLocaleString('en-IN'),
      ],
    ];

    if ('credits' in record) {
      fields.push([
        'Credits',
        String(record.credits),
      ]);
    }

    return (
      <div className="space-y-6">
        <PageHeader
          title={`${entity} Details`}
          description={record.name}

          actions={
            <Button
              variant="outline"
              onClick={goBack}
            >
              Back
            </Button>
          }
        />

        <Card>
          <CardContent className="space-y-6">
            <dl className="grid gap-6 sm:grid-cols-2">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">
                    {label}
                  </dt>

                  <dd className="break-words font-medium">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <Button
              onClick={() =>
                setView({
                  type: 'edit',
                  id: record.id,
                })
              }
            >
              Edit {entity}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${entity} Management`}
        description={`Manage academic ${kind}.`}

        actions={
          <Button
            onClick={() => {
              setConfirmation(null);
              setView({ type: 'create' });
            }}
          >
            <Plus size={18} />
            Add {entity}
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <input
            aria-label={`Search ${kind}`}
            placeholder={`Search ${kind}...`}
            className="rounded-input border bg-surface px-3 py-2"

            value={filters.search}

            onChange={(event) =>
              setFilters((old) => ({
                ...old,
                search: event.target.value,
                page: 1,
              }))
            }
          />

          <select
            aria-label="Filter by status"
            className="rounded-input border bg-surface px-3 py-2"

            value={filters.status}

            onChange={(event) =>
              setFilters((old) => ({
                ...old,

                status: event.target.value as
                  AcademicFilters['status'],

                page: 1,
              }))
            }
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
        </CardContent>
      </Card>

      {listQuery.isLoading ? (
        <PageLoader />
      ) : !listQuery.data ? (
        <ErrorState
          title={`Unable to load ${kind}`}
          message="Academic records are unavailable."

          onRetry={() => {
            void listQuery.refetch();
          }}
        />
      ) : (
        <Card>
          <CardContent className="space-y-4">
            {listQuery.isError && (
              <p role="alert" className="text-danger">
                Refresh failed. Showing cached records.
              </p>
            )}

            <DataTable
              columns={columns}
              data={listQuery.data.items}
              getRowId={(record) => record.id}
              caption={`${entity} records`}
              emptyMessage={`No ${kind} found`}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Total: {listQuery.data.pagination.total}
              </p>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"

                  disabled={
                    listQuery.data.pagination.page <= 1
                  }

                  onClick={() =>
                    setFilters((old) => ({
                      ...old,

                      page: Math.max(
                        1,
                        (listQuery.data?.pagination.page ?? 1) - 1
                      ),
                    }))
                  }
                >
                  Previous
                </Button>

                <span className="text-sm">
                  {listQuery.data.pagination.page}
                  {' / '}
                  {listQuery.data.pagination.totalPages}
                </span>

                <Button
                  variant="outline"

                  disabled={
                    listQuery.data.pagination.page >=
                    listQuery.data.pagination.totalPages
                  }

                  onClick={() =>
                    setFilters((old) => ({
                      ...old,

                      page:
                        (listQuery.data?.pagination.page ?? 1) + 1,
                    }))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {confirmation && (
        <Card>
          <CardContent className="space-y-4">
            <h2 className="font-semibold">
              {confirmation.action === 'delete'
                ? 'Confirm deletion'
                : 'Confirm status change'}
            </h2>

            <p>
              {confirmation.action === 'delete'
                ? 'Delete'
                : confirmation.record.status === 'ACTIVE'
                  ? 'Deactivate'
                  : 'Activate'}
              {' '}
              {confirmation.record.name}?
            </p>

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  setConfirmation(null)
                }
              >
                Cancel
              </Button>

              <Button
                loading={busy}
                disabled={busy}

                onClick={() => {
                  void confirmAction();
                }}
              >
                Confirm
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}