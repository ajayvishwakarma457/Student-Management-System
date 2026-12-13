import { useState } from 'react';

import { useNavigate } from 'react-router-dom';

import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';

import {
  Avatar,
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

import {
  useTeachers,
  useDeleteTeacher,
  useUpdateTeacherStatus,
} from '../hooks/useTeachers';

import type {
  Teacher,
  TeacherFilters,
} from '../types/teacher.types';

export default function TeacherListPage() {
  const navigate = useNavigate();

  const [filters, setFilters] =
    useState<TeacherFilters>({
      search: '',
      status: 'ALL',
      page: 1,
      limit: 10,
    });

  const [confirmation, setConfirmation] =
    useState<{
      teacher: Teacher;
      action: 'delete' | 'status';
    } | null>(null);

  const query = useTeachers(filters);

  const deleteTeacher = useDeleteTeacher();

  const updateStatus = useUpdateTeacherStatus();

  const busy =
    deleteTeacher.isPending ||
    updateStatus.isPending;

  async function confirmAction() {
    if (!confirmation || busy) return;

    try {
      if (confirmation.action === 'delete') {
        await deleteTeacher.mutateAsync(
          confirmation.teacher.id
        );
      } else {
        await updateStatus.mutateAsync({
          id: confirmation.teacher.id,

          status:
            confirmation.teacher.status === 'ACTIVE'
              ? 'INACTIVE'
              : 'ACTIVE',
        });
      }

      setConfirmation(null);
    } catch {
      // Error toast is handled by mutation hooks.
    }
  }

  const columns: TableColumn<Teacher>[] = [
    {
      key: 'employeeCode',
      header: 'Employee Code',

      render: (teacher) =>
        teacher.employeeCode,
    },
    {
      key: 'name',
      header: 'Teacher',

      render: (teacher) => {
        const name =
          `${teacher.firstName} ${teacher.lastName}`;

        return (
          <div className="flex items-center gap-3">
            <Avatar name={name} />

            <div>
              <p className="font-medium">
                {name}
              </p>

              <p className="text-xs text-muted">
                {teacher.email}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'qualification',
      header: 'Qualification',

      render: (teacher) =>
        teacher.qualification,
    },
    {
      key: 'specialization',
      header: 'Specialization',

      render: (teacher) =>
        teacher.specialization,
    },
    {
      key: 'status',
      header: 'Status',

      render: (teacher) => (
        <Badge variant={
          teacher.status === 'ACTIVE'
            ? 'success'
            : 'danger'
        }>
          {teacher.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',

      render: (teacher) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            aria-label="View teacher"
            onClick={() =>
              navigate(`/admin/teachers/${teacher.id}`)
            }
          >
            <Eye size={16} />
          </Button>

          <Button
            variant="ghost"
            aria-label="Edit teacher"
            onClick={() =>
              navigate(
                `/admin/teachers/${teacher.id}/edit`
              )
            }
          >
            <Pencil size={16} />
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            aria-label={
              teacher.status === 'ACTIVE'
                ? 'Deactivate teacher'
                : 'Activate teacher'
            }
            onClick={() =>
              setConfirmation({
                teacher,
                action: 'status',
              })
            }
          >
            {teacher.status === 'ACTIVE' ? (
              <UserX size={16} />
            ) : (
              <UserCheck size={16} />
            )}
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            aria-label="Delete teacher"
            onClick={() =>
              setConfirmation({
                teacher,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Management"
        description="Manage faculty members."
        actions={
          <Button
            onClick={() =>
              navigate('/admin/teachers/create')
            }
          >
            <Plus size={18} />
            Add Teacher
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <input
            aria-label="Search teachers"
            placeholder="Search teachers..."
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
            aria-label="Teacher status"
            className="rounded-input border bg-surface px-3 py-2"
            value={filters.status}
            onChange={(event) =>
              setFilters((old) => ({
                ...old,
                status: event.target.value as
                  TeacherFilters['status'],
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

      {query.isLoading ? (
        <PageLoader />
      ) : !query.data ? (
        <ErrorState
          title="Unable to load teachers"
          message="Teacher records are unavailable."
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <Card>
          <CardContent className="space-y-4">
            {query.isError && (
              <p
                role="alert"
                className="text-sm text-danger"
              >
                Refresh failed. Showing cached records.
              </p>
            )}

            <DataTable
              columns={columns}
              data={query.data.items}
              getRowId={(teacher) => teacher.id}
              caption="Teacher records"
              emptyMessage="No teachers found"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Total teachers:{' '}
                {query.data.pagination.total}
              </p>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={
                    query.data.pagination.page <= 1
                  }
                  onClick={() =>
                    setFilters((old) => ({
                      ...old,

                      page: Math.max(
                        1,
                        (query.data?.pagination.page ?? 1) - 1
                      ),
                    }))
                  }
                >
                  Previous
                </Button>

                <span className="text-sm">
                  {query.data.pagination.page}
                  {' / '}
                  {query.data.pagination.totalPages}
                </span>

                <Button
                  variant="outline"
                  disabled={
                    query.data.pagination.page >=
                    query.data.pagination.totalPages
                  }
                  onClick={() =>
                    setFilters((old) => ({
                      ...old,

                      page:
                        (query.data?.pagination.page ?? 1) + 1,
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
                : confirmation.teacher.status === 'ACTIVE'
                  ? 'Deactivate'
                  : 'Activate'}
              {' '}
              {confirmation.teacher.firstName}
              {' '}
              {confirmation.teacher.lastName}?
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