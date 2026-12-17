import { useState } from 'react';
import { useLocation } from 'react-router-dom';

import {
  Plus,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';

import {
  Button,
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

import { ConfirmationDialog } from
  '../../../components/common/ConfirmationDialog';

import EnrollmentForm from
  '../components/EnrollmentForm';

import {
  useEnrollments,
  useEnrollment,
  useEnrollmentOptions,
  useCreateEnrollment,
  useUpdateEnrollment,
  useUpdateEnrollmentStatus,
  useDeleteEnrollment,
} from '../hooks/useEnrollments';

import type {
  EnrollmentDetails,
  EnrollmentFilters,
} from '../types/enrollment.types';

type View =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; id: string }
  | { type: 'details'; id: string };

type Confirmation = {
  record: EnrollmentDetails;
  action: 'delete' | 'complete' | 'cancel';
};

const inputClass =
  'rounded-input border bg-surface px-3 py-2';

export default function EnrollmentListPage() {
  const location = useLocation();

  const [view, setView] = useState<View>(() => ({
    type: location.state?.openCreate === true
      ? 'create'
      : 'list',
  }));

  const [filters, setFilters] =
    useState<EnrollmentFilters>({
      search: '',
      studentId: '',
      courseId: '',
      status: 'ALL',
      page: 1,
      limit: 10,
    });

  const [confirmation, setConfirmation] =
    useState<Confirmation | null>(null);

  const selectedId =
    'id' in view ? view.id : '';

  const listQuery = useEnrollments(filters);

  const optionsQuery = useEnrollmentOptions();

  const detailsQuery = useEnrollment(selectedId);

  const createMutation = useCreateEnrollment();

  const updateMutation = useUpdateEnrollment();

  const statusMutation =
    useUpdateEnrollmentStatus();

  const deleteMutation = useDeleteEnrollment();

  const busy =
    createMutation.isPending ||
    updateMutation.isPending ||
    statusMutation.isPending ||
    deleteMutation.isPending;

  function goBack() {
    setView({ type: 'list' });
    setConfirmation(null);
  }

  function updateFilters(
    values: Partial<EnrollmentFilters>
  ) {
    setFilters((old) => ({
      ...old,
      ...values,
      page: 1,
    }));
  }

  async function confirmAction() {
    if (!confirmation) return;

    if (confirmation.action === 'delete') {
      await deleteMutation.mutateAsync(
        confirmation.record.id
      );
    } else {
      await statusMutation.mutateAsync({
        id: confirmation.record.id,

        status:
          confirmation.action === 'complete'
            ? 'COMPLETED'
            : 'CANCELLED',
      });
    }

    setConfirmation(null);
  }

  const columns: TableColumn<EnrollmentDetails>[] = [
    {
      key: 'student',
      header: 'Student',

      render: (record) => (
        <div>
          <p className="font-medium">
            {record.studentName}
          </p>

          <p className="text-xs text-muted">
            {record.rollNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course',

      render: (record) => (
        <div>
          <p className="font-medium">
            {record.courseName}
          </p>

          <p className="text-xs text-muted">
            {record.courseCode}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Enrollment Date',

      render: (record) => record.enrollmentDate,
    },
    {
      key: 'status',
      header: 'Status',

      render: (record) => (
        <Badge variant={
          record.status === 'ACTIVE'
            ? 'success'
            : record.status === 'COMPLETED'
              ? 'info'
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
            aria-label="View enrollment"
            disabled={busy}

            onClick={() =>
              setView({
                type: 'details',
                id: record.id,
              })
            }
          >
            <Eye size={16} />
          </Button>

          <Button
            variant="ghost"
            aria-label="Edit enrollment"

            disabled={
              busy || record.status !== 'ACTIVE'
            }

            onClick={() =>
              setView({
                type: 'edit',
                id: record.id,
              })
            }
          >
            <Pencil size={16} />
          </Button>

          <Button
            variant="ghost"
            disabled={
              busy || record.status !== 'ACTIVE'
            }

            onClick={() =>
              setConfirmation({
                record,
                action: 'complete',
              })
            }
          >
            Complete
          </Button>

          <Button
            variant="ghost"
            disabled={
              busy || record.status !== 'ACTIVE'
            }

            onClick={() =>
              setConfirmation({
                record,
                action: 'cancel',
              })
            }
          >
            Cancel
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            aria-label="Delete enrollment"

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

  if (
    optionsQuery.isLoading ||
    (selectedId && detailsQuery.isLoading)
  ) {
    return <PageLoader />;
  }

  if (
    optionsQuery.isError ||
    !optionsQuery.data
  ) {
    return (
      <ErrorState
        title="Enrollment options unavailable"
        message="Unable to load students and courses."

        onRetry={() => {
          void optionsQuery.refetch();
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
        <Button
          variant="outline"
          onClick={goBack}
        >
          Back
        </Button>

        <ErrorState
          title="Enrollment unavailable"
          message="Unable to retrieve enrollment."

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
          title="Create Enrollment"
          description="Register a student for a course."
        />

        <EnrollmentForm
          key="create"
          options={optionsQuery.data}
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
          title="Edit Enrollment"
          description="Update enrollment information."
        />

        <EnrollmentForm
          key={record.id}
          options={optionsQuery.data}
          submitting={busy}

          defaultValues={{
            studentId: record.studentId,
            courseId: record.courseId,
            enrollmentDate: record.enrollmentDate,
            notes: record.notes,
          }}

          onSubmit={async (values) => {
            await updateMutation.mutateAsync({
              id: record.id,

              input: {
                enrollmentDate: values.enrollmentDate,
                notes: values.notes,
              },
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
      ['Enrollment ID', record.id],
      ['Student', record.studentName],
      ['Roll Number', record.rollNumber],
      ['Course', record.courseName],
      ['Course Code', record.courseCode],
      ['Enrollment Date', record.enrollmentDate],
      ['Status', record.status],
      ['Notes', record.notes || '-'],
      [
        'Created At',
        new Date(record.createdAt)
          .toLocaleString('en-IN'),
      ],
      [
        'Updated At',
        new Date(record.updatedAt)
          .toLocaleString('en-IN'),
      ],
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Enrollment Details"
          description="View student course registration."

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
              disabled={record.status !== 'ACTIVE'}

              onClick={() =>
                setView({
                  type: 'edit',
                  id: record.id,
                })
              }
            >
              Edit Enrollment
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollment Management"
        description="Manage student course registrations."

        actions={
          <Button
            onClick={() =>
              setView({ type: 'create' })
            }
          >
            <Plus size={18} />
            Enroll Student
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <input
            aria-label="Search enrollments"
            placeholder="Search enrollments..."
            className={inputClass}
            value={filters.search}

            onChange={(event) =>
              updateFilters({
                search: event.target.value,
              })
            }
          />

          <select
            aria-label="Filter by student"
            className={inputClass}
            value={filters.studentId}

            onChange={(event) =>
              updateFilters({
                studentId: event.target.value,
              })
            }
          >
            <option value="">All Students</option>

            {optionsQuery.data.students.map(
              (student) => (
                <option
                  key={student.id}
                  value={student.id}
                >
                  {student.name}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Filter by course"
            className={inputClass}
            value={filters.courseId}

            onChange={(event) =>
              updateFilters({
                courseId: event.target.value,
              })
            }
          >
            <option value="">All Courses</option>

            {optionsQuery.data.courses.map(
              (course) => (
                <option
                  key={course.id}
                  value={course.id}
                >
                  {course.name}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Filter by status"
            className={inputClass}
            value={filters.status}

            onChange={(event) =>
              updateFilters({
                status: event.target.value as
                  EnrollmentFilters['status'],
              })
            }
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </CardContent>
      </Card>

      {listQuery.isLoading ? (
        <PageLoader />
      ) : !listQuery.data ? (
        <ErrorState
          title="Unable to load enrollments"
          message="Enrollment records are unavailable."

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
              caption="Enrollment records"
              emptyMessage="No enrollments found"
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

      <ConfirmationDialog
        open={Boolean(confirmation)}

        onOpenChange={(open) => {
          if (!open) {
            setConfirmation(null);
          }
        }}

        title={
          confirmation?.action === 'delete'
            ? 'Delete Enrollment'
            : confirmation?.action === 'complete'
              ? 'Complete Enrollment'
              : 'Cancel Enrollment'
        }

        description={
          confirmation
            ? `${confirmation.action.toUpperCase()} enrollment for ${confirmation.record.studentName} in ${confirmation.record.courseName}?`
            : ''
        }

        confirmLabel="Confirm"
        onConfirm={confirmAction}
      />
    </div>
  );
}