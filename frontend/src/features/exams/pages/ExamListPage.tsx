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

import { ConfirmationDialog } from
  '../../../components/common/ConfirmationDialog';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import ExamForm from '../components/ExamForm';

import {
  useExams,
  useExam,
  useExamOptions,
  useCreateExam,
  useUpdateExam,
  useUpdateExamStatus,
  useDeleteExam,
} from '../hooks/useExams';

import type {
  ExamDetails,
  ExamFilters,
  ExamStatus,
} from '../types/exam.types';

type View =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; id: string }
  | { type: 'details'; id: string };

type Confirmation = {
  exam: ExamDetails;
  action: 'delete' | ExamStatus;
};

const inputClass =
  'rounded-input border bg-surface px-3 py-2';

export default function ExamListPage() {
  const location = useLocation();

  const [view, setView] = useState<View>(() => ({
    type: location.state?.openCreate === true
      ? 'create'
      : 'list',
  }));

  const [filters, setFilters] =
    useState<ExamFilters>({
      search: '',
      courseId: '',
      subjectId: '',
      status: 'ALL',
      page: 1,
      limit: 10,
    });

  const [confirmation, setConfirmation] =
    useState<Confirmation | null>(null);

  const selectedId =
    'id' in view ? view.id : '';

  const listQuery = useExams(filters);
  const detailsQuery = useExam(selectedId);
  const optionsQuery = useExamOptions();

  const createMutation = useCreateExam();
  const updateMutation = useUpdateExam();
  const statusMutation = useUpdateExamStatus();
  const deleteMutation = useDeleteExam();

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
    values: Partial<ExamFilters>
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
        confirmation.exam.id
      );
    } else {
      await statusMutation.mutateAsync({
        id: confirmation.exam.id,
        status: confirmation.action,
      });
    }

    setConfirmation(null);
  }

  const columns: TableColumn<ExamDetails>[] = [
    {
      key: 'name',
      header: 'Exam',

      render: (exam) => (
        <div>
          <p className="font-medium">
            {exam.name}
          </p>

          <p className="text-xs text-muted">
            {exam.type.replaceAll('_', ' ')}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Course / Subject',

      render: (exam) => (
        <div>
          <p>{exam.courseName}</p>

          <p className="text-xs text-muted">
            {exam.subjectName}
          </p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule (IST)',

      render: (exam) => (
        <div>
          <p>{exam.examDate}</p>

          <p className="text-xs text-muted">
            {exam.startTime}
            {' · '}
            {exam.duration} min
          </p>
        </div>
      ),
    },
    {
      key: 'marks',
      header: 'Marks',

      render: (exam) => (
        <div>
          <p>Total: {exam.totalMarks}</p>

          <p className="text-xs text-muted">
            Pass: {exam.passingMarks}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',

      render: (exam) => (
        <Badge variant={
          exam.status === 'COMPLETED'
            ? 'success'
            : exam.status === 'ONGOING'
              ? 'warning'
              : exam.status === 'CANCELLED'
                ? 'danger'
                : 'info'
        }>
          {exam.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',

      render: (exam) => (
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            aria-label="View exam"
            disabled={busy}

            onClick={() =>
              setView({
                type: 'details',
                id: exam.id,
              })
            }
          >
            <Eye size={16} />
          </Button>

          <Button
            variant="ghost"
            aria-label="Edit exam"

            disabled={
              busy || exam.status !== 'SCHEDULED'
            }

            onClick={() =>
              setView({
                type: 'edit',
                id: exam.id,
              })
            }
          >
            <Pencil size={16} />
          </Button>

          {exam.status === 'SCHEDULED' && (
            <>
              <Button
                variant="ghost"
                disabled={busy}

                onClick={() =>
                  setConfirmation({
                    exam,
                    action: 'ONGOING',
                  })
                }
              >
                Start
              </Button>

              <Button
                variant="ghost"
                disabled={busy}

                onClick={() =>
                  setConfirmation({
                    exam,
                    action: 'CANCELLED',
                  })
                }
              >
                Cancel
              </Button>
            </>
          )}

          {exam.status === 'ONGOING' && (
            <Button
              variant="ghost"
              disabled={busy}

              onClick={() =>
                setConfirmation({
                  exam,
                  action: 'COMPLETED',
                })
              }
            >
              Complete
            </Button>
          )}

          <Button
            variant="ghost"
            aria-label="Delete exam"

            disabled={
              busy ||
              exam.status === 'ONGOING' ||
              exam.status === 'COMPLETED'
            }

            onClick={() =>
              setConfirmation({
                exam,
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
        title="Exam options unavailable"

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
          title="Exam unavailable"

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
          title="Create Exam"
          description="Schedule a new examination."
        />

        <ExamForm
          key="create"
          options={optionsQuery.data}
          submitting={busy}

          onSubmit={async (values) => {
            const exam =
              await createMutation.mutateAsync(values);

            setView({
              type: 'details',
              id: exam.id,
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
    const exam = detailsQuery.data;

    return (
      <div className="space-y-6">
        <PageHeader
          title="Edit Exam"
          description="Update examination details."
        />

        <ExamForm
          key={exam.id}
          options={optionsQuery.data}
          submitting={busy}

          defaultValues={{
            name: exam.name,
            courseId: exam.courseId,
            subjectId: exam.subjectId,
            type: exam.type,
            examDate: exam.examDate,
            startTime: exam.startTime,
            duration: exam.duration,
            totalMarks: exam.totalMarks,
            passingMarks: exam.passingMarks,
            description: exam.description,
          }}

          onSubmit={async (values) => {
            await updateMutation.mutateAsync({
              id: exam.id,
              input: values,
            });

            setView({
              type: 'details',
              id: exam.id,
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
    const exam = detailsQuery.data;

    const fields = [
      ['Exam ID', exam.id],
      ['Exam Name', exam.name],
      ['Course', exam.courseName],
      ['Subject', exam.subjectName],
      ['Exam Type', exam.type],
      ['Exam Date', exam.examDate],
      ['Start Time (IST)', exam.startTime],
      ['Duration', `${exam.duration} minutes`],
      ['Total Marks', exam.totalMarks],
      ['Passing Marks', exam.passingMarks],
      ['Status', exam.status],
      ['Description', exam.description || '-'],
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Exam Details"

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
              disabled={exam.status !== 'SCHEDULED'}

              onClick={() =>
                setView({
                  type: 'edit',
                  id: exam.id,
                })
              }
            >
              Edit Exam
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Management"
        description="Manage academic examinations."

        actions={
          <Button
            onClick={() =>
              setView({ type: 'create' })
            }
          >
            <Plus size={18} />
            Create Exam
          </Button>
        }
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <input
            aria-label="Search exams"
            className={inputClass}
            placeholder="Search exams..."
            value={filters.search}

            onChange={(event) =>
              updateFilters({
                search: event.target.value,
              })
            }
          />

          <select
            aria-label="Filter by course"
            className={inputClass}
            value={filters.courseId}

            onChange={(event) =>
              updateFilters({
                courseId: event.target.value,
                subjectId: '',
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
            aria-label="Filter by subject"
            className={inputClass}
            value={filters.subjectId}

            onChange={(event) =>
              updateFilters({
                subjectId: event.target.value,
              })
            }
          >
            <option value="">All Subjects</option>

            {optionsQuery.data.subjects
              .filter((subject) =>
                !filters.courseId ||
                subject.courseId === filters.courseId
              )
              .map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                >
                  {subject.name}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by status"
            className={inputClass}
            value={filters.status}

            onChange={(event) =>
              updateFilters({
                status: event.target.value as
                  ExamFilters['status'],
              })
            }
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </CardContent>
      </Card>

      {listQuery.isLoading ? (
        <PageLoader />
      ) : !listQuery.data ? (
        <ErrorState
          title="Unable to load exams"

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
              getRowId={(exam) => exam.id}
              caption="Examination records"
              emptyMessage="No exams found."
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

        title="Confirm Exam Action"

        description={
          confirmation
            ? `Apply ${confirmation.action} to ${confirmation.exam.name}?`
            : ''
        }

        confirmLabel="Confirm"
        onConfirm={confirmAction}
      />
    </div>
  );
}