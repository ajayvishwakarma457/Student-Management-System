import { useState } from 'react';

import {
  Save,
  CheckCircle,
  RefreshCw,
} from 'lucide-react';

import {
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

import AttendanceSummary from
  '../components/AttendanceSummary';

import {
  useAttendance,
  useAttendanceOptions,
  useSaveAttendance,
  useStudentAttendanceReport,
} from '../hooks/useAttendance';

import { getAttendanceToday } from
  '../schemas/attendance.schema';

import { calculateAttendanceStatistics } from
  '../services/attendance.service';

import type {
  AttendanceFilters,
  AttendanceRow,
  AttendanceStatus,
} from '../types/attendance.types';

const statuses: AttendanceStatus[] = [
  'PRESENT',
  'ABSENT',
  'LATE',
  'EXCUSED',
];

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

interface EditorProps {
  filters: AttendanceFilters;
  records: AttendanceRow[];
}

function AttendanceEditor({
  filters,
  records,
}: EditorProps) {
  const [drafts, setDrafts] = useState<
    Record<string, Partial<AttendanceRow>>
  >({});

  const [search, setSearch] = useState('');

  const [reportStudentId, setReportStudentId] =
    useState('');

  const saveMutation = useSaveAttendance();

  const reportQuery = useStudentAttendanceReport(
    reportStudentId,
    filters.subjectId
  );

  const busy = saveMutation.isPending;

  const rows = records.map((record) => ({
    ...record,
    ...drafts[record.studentId],
  }));

  const statistics =
    calculateAttendanceStatistics(rows);

  const hasChanges = Object.keys(drafts).length > 0;

  const visibleRows = rows.filter((row) =>
    `${row.studentName} ${row.rollNumber}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  function updateRow(
    studentId: string,
    changes: Partial<AttendanceRow>
  ) {
    setDrafts((old) => ({
      ...old,

      [studentId]: {
        ...old[studentId],
        ...changes,
      },
    }));
  }

  function markAll(status: AttendanceStatus) {
    setDrafts((old) => {
      const next = { ...old };

      for (const row of rows) {
        if (!row.editable) continue;

        next[row.studentId] = {
          ...next[row.studentId],
          status,
        };
      }

      return next;
    });
  }

  async function saveAttendance() {
    if (busy) return;

    const changedRows = rows.filter(
      (row) =>
        row.editable &&
        Boolean(drafts[row.studentId])
    );

    if (
      changedRows.length === 0 ||
      changedRows.some((row) => !row.status)
    ) {
      return;
    }

    try {
      await saveMutation.mutateAsync({
        ...filters,

        records: changedRows.flatMap((row) =>
          row.status
            ? [{
                studentId: row.studentId,
                status: row.status,
                remarks: row.remarks,
              }]
            : []
        ),
      });

      setDrafts({});
    } catch {
      // Error notification handled by mutation hook.
    }
  }

  const columns: TableColumn<AttendanceRow>[] = [
    {
      key: 'student',
      header: 'Student',

      render: (row) => (
        <div>
          <p className="font-medium">
            {row.studentName}
          </p>

          <p className="text-xs text-muted">
            {row.rollNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Attendance Status',

      render: (row) => (
        <select
          aria-label={`Attendance for ${row.studentName}`}
          className={inputClass}
          value={row.status ?? ''}
          disabled={busy || !row.editable}

          onChange={(event) =>
            updateRow(row.studentId, {
              status: event.target.value
                ? event.target.value as AttendanceStatus
                : null,
            })
          }
        >
          <option value="" disabled>
            Not marked
          </option>

          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'remarks',
      header: 'Remarks',

      render: (row) => (
        <input
          aria-label={`Remarks for ${row.studentName}`}
          className={inputClass}
          placeholder="Optional remarks"
          maxLength={500}
          value={row.remarks}
          disabled={busy || !row.editable}

          onChange={(event) =>
            updateRow(row.studentId, {
              remarks: event.target.value,
            })
          }
        />
      ),
    },
    {
      key: 'record',
      header: 'Record',

      render: (row) => (
        <span className="text-sm text-muted">
          {drafts[row.studentId]
            ? 'Unsaved'
            : row.attendanceId
              ? 'Saved'
              : 'New'}
        </span>
      ),
    },
    {
      key: 'report',
      header: 'Report',

      render: (row) => (
        <Button
          variant="ghost"

          onClick={() =>
            setReportStudentId(row.studentId)
          }
        >
          View Report
        </Button>
      ),
    },
  ];

  const invalidDraft = rows.some(
    (row) =>
      Boolean(drafts[row.studentId]) &&
      !row.status
  );

  return (
    <div className="space-y-6">
      <AttendanceSummary statistics={statistics} />

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              aria-label="Search students"
              className={inputClass}
              placeholder="Search students..."
              value={search}

              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            <Button
              variant="outline"
              disabled={busy || rows.length === 0}

              onClick={() => markAll('PRESENT')}
            >
              <CheckCircle size={16} />
              Mark All Present
            </Button>

            <Button
              variant="outline"
              disabled={busy || rows.length === 0}

              onClick={() => markAll('ABSENT')}
            >
              Mark All Absent
            </Button>

            <Button
              variant="outline"
              disabled={busy || !hasChanges}

              onClick={() => setDrafts({})}
            >
              <RefreshCw size={16} />
              Reset Changes
            </Button>
          </div>

          {hasChanges && (
            <p role="status" className="text-sm text-warning">
              You have unsaved attendance changes.
            </p>
          )}

          {invalidDraft && (
            <p role="alert" className="text-sm text-danger">
              Select an attendance status for every
              changed student.
            </p>
          )}

          <DataTable
            columns={columns}
            data={visibleRows}
            getRowId={(row) => row.studentId}
            caption="Daily attendance"
            emptyMessage="No eligible students found."
          />

          <div className="flex justify-end">
            <Button
              loading={busy}

              disabled={
                busy ||
                !hasChanges ||
                invalidDraft
              }

              onClick={() => {
                void saveAttendance();
              }}
            >
              <Save size={18} />
              Save Attendance
            </Button>
          </div>
        </CardContent>
      </Card>

      {reportStudentId && (
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">
                Student Subject Attendance Report
              </h2>

              <Button
                variant="outline"
                onClick={() => setReportStudentId('')}
              >
                Close
              </Button>
            </div>

            <p className="text-sm text-muted">
              {rows.find(
                (row) => row.studentId === reportStudentId
              )?.studentName}
              {' — '}
              All saved dates for this subject.
            </p>

            {reportQuery.isLoading ? (
              <PageLoader />
            ) : reportQuery.isError ? (
              <ErrorState
                title="Report unavailable"

                onRetry={() => {
                  void reportQuery.refetch();
                }}
              />
            ) : reportQuery.data ? (
              <AttendanceSummary
                statistics={reportQuery.data}
              />
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AttendanceSession({
  filters,
}: {
  filters: AttendanceFilters;
}) {
  const query = useAttendance(filters);

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Attendance unavailable"
        message="Unable to load attendance records."

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  return (
    <AttendanceEditor
      filters={filters}
      records={query.data}
    />
  );
}

export default function AttendanceListPage() {
  const [filters, setFilters] =
    useState<AttendanceFilters>({
      courseId: '',
      subjectId: '',
      date: getAttendanceToday(),
    });

  const [session, setSession] =
    useState<AttendanceFilters | null>(null);

  const optionsQuery = useAttendanceOptions();

  if (optionsQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    optionsQuery.isError ||
    !optionsQuery.data
  ) {
    return (
      <ErrorState
        title="Attendance options unavailable"

        onRetry={() => {
          void optionsQuery.refetch();
        }}
      />
    );
  }

  const subjects = optionsQuery.data.subjects.filter(
    (subject) =>
      subject.courseId === filters.courseId
  );

  const canLoad =
    Boolean(filters.courseId) &&
    Boolean(filters.subjectId) &&
    Boolean(filters.date) &&
    filters.date <= getAttendanceToday();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Manage daily student attendance."
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <Card>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label htmlFor="attendance-course">
                Course
              </label>

              <select
                id="attendance-course"
                className={inputClass}
                value={filters.courseId}
                disabled={Boolean(session)}

                onChange={(event) =>
                  setFilters((old) => ({
                    ...old,
                    courseId: event.target.value,
                    subjectId: '',
                  }))
                }
              >
                <option value="">Select Course</option>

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
            </div>

            <div className="space-y-2">
              <label htmlFor="attendance-subject">
                Subject
              </label>

              <select
                id="attendance-subject"
                className={inputClass}
                value={filters.subjectId}

                disabled={
                  !filters.courseId ||
                  Boolean(session)
                }

                onChange={(event) =>
                  setFilters((old) => ({
                    ...old,
                    subjectId: event.target.value,
                  }))
                }
              >
                <option value="">Select Subject</option>

                {subjects.map((subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                  >
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="attendance-date">
                Attendance Date
              </label>

              <input
                id="attendance-date"
                type="date"
                className={inputClass}
                value={filters.date}
                max={getAttendanceToday()}
                disabled={Boolean(session)}

                onChange={(event) =>
                  setFilters((old) => ({
                    ...old,
                    date: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          {session ? (
            <Button
              variant="outline"

              onClick={() => {
                if (
                  window.confirm(
                    'Close attendance session? Unsaved changes will be discarded.'
                  )
                ) {
                  setSession(null);
                }
              }}
            >
              Change Selection
            </Button>
          ) : (
            <Button
              disabled={!canLoad}
              onClick={() => setSession({ ...filters })}
            >
              Load Students
            </Button>
          )}
        </CardContent>
      </Card>

      {session && (
        <AttendanceSession
          key={`${session.courseId}:${session.subjectId}:${session.date}`}
          filters={session}
        />
      )}
    </div>
  );
}