import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';

import {
  Button,
  Card,
  CardContent,
  Badge,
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
  useStudents,
  useDeleteStudent,
  useUpdateStudentStatus,
} from '../hooks/useStudents';

import type {
  Student,
  StudentFilters,
} from '../types/student.types';

export default function StudentListPage() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState<StudentFilters>({
    search: '',
    status: 'ALL',
    page: 1,
    limit: 10,
  });

  const [confirmation, setConfirmation] = useState<{
    student: Student;
    action: 'delete' | 'status';
  } | null>(null);

  const query = useStudents(filters);
  const deleteStudent = useDeleteStudent();
  const updateStatus = useUpdateStudentStatus();

  const busy =
    deleteStudent.isPending ||
    updateStatus.isPending;

  async function confirmAction() {
    if (!confirmation || busy) return;

    try {
      if (confirmation.action === 'delete') {
        await deleteStudent.mutateAsync(
          confirmation.student.id
        );
      } else {
        await updateStatus.mutateAsync({
          id: confirmation.student.id,
          status: confirmation.student.status === 'ACTIVE'
            ? 'INACTIVE'
            : 'ACTIVE',
        });
      }

      setConfirmation(null);
    } catch {
      // Error notification handled by mutation hook.
    }
  }

  const columns: TableColumn<Student>[] = [
    {
      key: 'rollNumber',
      header: 'Roll Number',
      render: (student) => student.rollNumber,
    },
    {
      key: 'name',
      header: 'Student',
      render: (student) => (
        <div>
          <p className="font-medium">
            {student.firstName} {student.lastName}
          </p>
          <p className="text-xs text-muted">
            {student.email}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (student) => (
        <Badge variant={
          student.status === 'ACTIVE'
            ? 'success'
            : 'danger'
        }>
          {student.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (student) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            aria-label="View student"
            onClick={() =>
              navigate(`/admin/students/${student.id}`)
            }
          >
            <Eye size={16} />
          </Button>

          <Button
            variant="ghost"
            aria-label="Edit student"
            onClick={() =>
              navigate(`/admin/students/${student.id}/edit`)
            }
          >
            <Pencil size={16} />
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              setConfirmation({
                student,
                action: 'status',
              })
            }
          >
            {student.status === 'ACTIVE'
              ? 'Deactivate'
              : 'Activate'}
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            aria-label="Delete student"
            onClick={() =>
              setConfirmation({
                student,
                action: 'delete',
              })
            }
          >
            <Trash2 size={16} className="text-danger" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Management"
        description="Manage students and academic records."
        actions={
          <Button onClick={() =>
            navigate('/admin/students/create')
          }>
            <Plus size={18} />
            Add Student
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <input
            aria-label="Search students"
            placeholder="Search students..."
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
            aria-label="Student status"
            className="rounded-input border bg-surface px-3 py-2"
            value={filters.status}
            onChange={(event) =>
              setFilters((old) => ({
                ...old,
                status: event.target.value as StudentFilters['status'],
                page: 1,
              }))
            }
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </CardContent>
      </Card>

      {query.isLoading ? (
        <PageLoader />
      ) : !query.data ? (
        <ErrorState
          title="Unable to load students"
          message="Student records are unavailable."
          onRetry={() => { void query.refetch(); }}
        />
      ) : (
        <Card>
          <CardContent className="space-y-4">
            {query.isError && (
              <p role="alert" className="text-danger">
                Refresh failed. Showing cached records.
              </p>
            )}

            <DataTable
              columns={columns}
              data={query.data.items}
              getRowId={(student) => student.id}
              caption="Student records"
              emptyMessage="No students found"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Total: {query.data.pagination.total}
              </p>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={query.data.pagination.page <= 1}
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

                <span>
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
              Confirm {confirmation.action}
            </h2>

            <p>
              {confirmation.student.firstName}
              {' '}
              {confirmation.student.lastName}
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
                onClick={() => { void confirmAction(); }}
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