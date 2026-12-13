import { useState } from 'react';

import {
  Link,
  useNavigate,
} from 'react-router-dom';

import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';

import {
  Button,
  Card,
  CardContent,
  Avatar,
  Badge,
} from '../../../components/ui';

import { PageHeader } from '../../../components/common/PageHeader';

import PageLoader from '../../../components/common/PageLoader';

import { ErrorState } from '../../../components/common/ErrorState';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import { useAuthStore } from '../../../stores';

import {
  useUsers,
  useDeleteUser,
  useUpdateUserStatus,
} from '../hooks/useUsers';

import type {
  User,
  UserFilters,
} from '../types/user.types';

export default function UserListPage() {
  const navigate = useNavigate();

  const currentUser = useAuthStore(
    (state) => state.user
  );

  const [filters, setFilters] =
    useState<UserFilters>({
      search: '',
      role: 'ALL',
      status: 'ALL',
      page: 1,
      limit: 10,
    });

  const [confirmation, setConfirmation] =
    useState<{
      user: User;
      action: 'delete' | 'status';
    } | null>(null);

  const usersQuery = useUsers(filters);

  const deleteUser = useDeleteUser();

  const updateStatus = useUpdateUserStatus();

  const busy =
    deleteUser.isPending ||
    updateStatus.isPending;

  function updateFilters(
    values: Partial<UserFilters>
  ) {
    setFilters((previous) => ({
      ...previous,
      ...values,
      page: 1,
    }));
  }

  async function confirmAction() {
    if (!confirmation || busy) return;

    try {
      if (confirmation.action === 'delete') {
        await deleteUser.mutateAsync(
          confirmation.user.id
        );
      } else {
        await updateStatus.mutateAsync({
          id: confirmation.user.id,
          isActive: !confirmation.user.isActive,
        });
      }

      setConfirmation(null);
    } catch {
      // Mutation hook displays the error toast.
    }
  }

  const columns: TableColumn<User>[] = [
    {
      key: 'name',
      header: 'User',
      render: (user) => (
        <div className="flex items-center gap-3">
          <Avatar name={user.name} />

          <div>
            <p className="font-medium">
              {user.name}
            </p>

            <p className="text-xs text-muted">
              {user.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (user) => user.role,
    },
    {
      key: 'status',
      header: 'Status',
      render: (user) => (
        <Badge
          variant={
            user.isActive ? 'success' : 'danger'
          }
        >
          {user.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (user) =>
        new Date(user.createdAt)
          .toLocaleDateString('en-IN'),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (user) => {
        const protectedUser =
          user.id === 'mock-admin' ||
          user.id === currentUser?.id ||
          user.email === currentUser?.email;

        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              aria-label={`View ${user.name}`}
              onClick={() =>
                navigate(`/admin/users/${user.id}`)
              }
            >
              <Eye size={16} />
            </Button>

            <Button
              variant="ghost"
              disabled={protectedUser || busy}
              aria-label={`Edit ${user.name}`}
              onClick={() =>
                navigate(
                  `/admin/users/${user.id}/edit`
                )
              }
            >
              <Pencil size={16} />
            </Button>

            <Button
              variant="ghost"
              disabled={protectedUser || busy}
              aria-label={
                user.isActive
                  ? `Deactivate ${user.name}`
                  : `Activate ${user.name}`
              }
              onClick={() =>
                setConfirmation({
                  user,
                  action: 'status',
                })
              }
            >
              {user.isActive ? (
                <UserX size={16} />
              ) : (
                <UserCheck size={16} />
              )}
            </Button>

            <Button
              variant="ghost"
              disabled={protectedUser || busy}
              aria-label={`Delete ${user.name}`}
              onClick={() =>
                setConfirmation({
                  user,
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
        );
      },
    },
  ];

  const fieldClassName =
    'rounded-input border bg-surface px-3 py-2 text-sm';

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage system users and roles."
        actions={
          <Button
            onClick={() =>
              navigate('/admin/users/create')
            }
          >
            <Plus size={18} />
            Add User
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic users only.
      </p>

      <Card>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-3">
            <input
              aria-label="Search users"
              placeholder="Search name or email..."
              className={fieldClassName}
              value={filters.search}
              onChange={(event) =>
                updateFilters({
                  search: event.target.value,
                })
              }
            />

            <select
              aria-label="Filter by role"
              className={fieldClassName}
              value={filters.role}
              onChange={(event) =>
                updateFilters({
                  role: event.target.value as
                    UserFilters['role'],
                })
              }
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="TEACHER">Teacher</option>
              <option value="STUDENT">Student</option>
            </select>

            <select
              aria-label="Filter by status"
              className={fieldClassName}
              value={filters.status}
              onChange={(event) =>
                updateFilters({
                  status: event.target.value as
                    UserFilters['status'],
                })
              }
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {usersQuery.isLoading ? (
        <PageLoader />
      ) : !usersQuery.data ? (
        <ErrorState
          title="Unable to load users"
          message="User information is unavailable."
          onRetry={() => {
            void usersQuery.refetch();
          }}
        />
      ) : (
        <Card>
          <CardContent className="space-y-4">
            {usersQuery.isError && (
              <p role="alert" className="text-sm text-danger">
                Refresh failed. Showing cached users.
              </p>
            )}

            <DataTable
              columns={columns}
              data={usersQuery.data.items}
              getRowId={(user) => user.id}
              caption="System users"
              emptyMessage="No users found"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Total users:{' '}
                {usersQuery.data.pagination.total}
              </p>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={
                    usersQuery.data.pagination.page <= 1
                  }
                  onClick={() =>
                    setFilters((previous) => ({
                      ...previous,
                      page: Math.max(
                        1,
                        (usersQuery.data?.pagination.page ?? 1) - 1
                      ),
                    }))
                  }
                >
                  Previous
                </Button>

                <span className="text-sm">
                  {usersQuery.data.pagination.page}
                  {' / '}
                  {usersQuery.data.pagination.totalPages}
                </span>

                <Button
                  variant="outline"
                  disabled={
                    usersQuery.data.pagination.page >=
                    usersQuery.data.pagination.totalPages
                  }
                  onClick={() =>
                    setFilters((previous) => ({
                      ...previous,
                      page:
                        (usersQuery.data?.pagination.page ?? 1) + 1,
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

            <p className="text-sm text-muted">
              {confirmation.action === 'delete'
                ? 'Delete'
                : confirmation.user.isActive
                  ? 'Deactivate'
                  : 'Activate'}{' '}
              {confirmation.user.name}?
            </p>

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmation(null)}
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

      <Link
        to="/admin/dashboard"
        className="text-sm text-primary-600"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}