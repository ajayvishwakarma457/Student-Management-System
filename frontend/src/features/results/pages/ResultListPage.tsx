import { useState } from 'react';

import {
  Save,
  Trash2,
  FileText,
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

import {
  useResultOptions,
  useResults,
  useSaveResults,
  useDeleteResult,
  useReportCard,
} from '../hooks/useResults';

import { calculateResult } from
  '../utils/calculate-result';

import ReportCard from
  '../components/ReportCard';

import type { ResultRow } from
  '../types/result.types';

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

interface EditorProps {
  examId: string;
  totalMarks: number;
  passingMarks: number;
  records: ResultRow[];
}

interface Draft {
  marks: string;
  remarks: string;
}

function ResultEditor({
  examId,
  totalMarks,
  passingMarks,
  records,
}: EditorProps) {
  const [drafts, setDrafts] = useState<
    Record<string, Draft>
  >({});

  const [search, setSearch] = useState('');

  const [deleteId, setDeleteId] =
    useState<string | null>(null);

  const saveMutation = useSaveResults();
  const deleteMutation = useDeleteResult();

  const busy =
    saveMutation.isPending ||
    deleteMutation.isPending;

  function getDraft(row: ResultRow): Draft {
    return drafts[row.studentId] ?? {
      marks: row.result
        ? String(row.result.marksObtained)
        : '',

      remarks: row.result?.remarks ?? '',
    };
  }

  function updateDraft(
    row: ResultRow,
    values: Partial<Draft>
  ) {
    setDrafts((old) => ({
      ...old,

      [row.studentId]: {
        ...(
          old[row.studentId] ?? {
            marks: row.result
              ? String(row.result.marksObtained)
              : '',

            remarks: row.result?.remarks ?? '',
          }
        ),

        ...values,
      },
    }));
  }

  function isValid(draft: Draft) {
    const marks = Number(draft.marks);

    return (
      draft.marks.trim() !== '' &&
      Number.isInteger(marks) &&
      marks >= 0 &&
      marks <= totalMarks &&
      draft.remarks.length <= 500
    );
  }

  const changedRows = records.filter(
    (row) => Boolean(drafts[row.studentId])
  );

  const invalid = changedRows.some(
    (row) => !isValid(getDraft(row))
  );

  async function saveResults() {
    if (
      busy ||
      invalid ||
      changedRows.length === 0
    ) {
      return;
    }

    try {
      await saveMutation.mutateAsync({
        examId,

        records: changedRows.map((row) => ({
          studentId: row.studentId,

          marksObtained:
            Number(getDraft(row).marks),

          remarks: getDraft(row).remarks,
        })),
      });

      setDrafts({});
    } catch {
      // Mutation hook handles notifications.
    }
  }

  const columns: TableColumn<ResultRow>[] = [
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
      key: 'marks',
      header: `Marks / ${totalMarks}`,

      render: (row) => (
        <input
          type="number"
          min={0}
          max={totalMarks}
          step={1}
          className="w-24 rounded-input border bg-surface p-2"
          aria-label={`Marks for ${row.studentName}`}
          value={getDraft(row).marks}
          disabled={busy}

          onChange={(event) =>
            updateDraft(row, {
              marks: event.target.value,
            })
          }
        />
      ),
    },
    {
      key: 'percentage',
      header: 'Percentage',

      render: (row) => {
        const draft = getDraft(row);

        if (!isValid(draft)) return '-';

        return `${calculateResult(
          Number(draft.marks),
          totalMarks,
          passingMarks
        ).percentage}%`;
      },
    },
    {
      key: 'grade',
      header: 'Grade',

      render: (row) => {
        const draft = getDraft(row);

        if (!isValid(draft)) return '-';

        return calculateResult(
          Number(draft.marks),
          totalMarks,
          passingMarks
        ).grade;
      },
    },
    {
      key: 'status',
      header: 'Result',

      render: (row) => {
        const draft = getDraft(row);

        if (!isValid(draft)) {
          return (
            <Badge variant="default">
              Pending
            </Badge>
          );
        }

        const result = calculateResult(
          Number(draft.marks),
          totalMarks,
          passingMarks
        );

        return (
          <Badge variant={
            result.status === 'PASS'
              ? 'success'
              : 'danger'
          }>
            {result.status}
          </Badge>
        );
      },
    },
    {
      key: 'remarks',
      header: 'Remarks',

      render: (row) => (
        <input
          className={inputClass}
          aria-label={`Remarks for ${row.studentName}`}
          value={getDraft(row).remarks}
          maxLength={500}
          disabled={busy}

          onChange={(event) =>
            updateDraft(row, {
              remarks: event.target.value,
            })
          }
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',

      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">
            {drafts[row.studentId]
              ? 'Unsaved'
              : row.result
                ? 'Saved'
                : 'New'}
          </span>

          <Button
            variant="ghost"
            aria-label="Delete result"
            disabled={
              busy ||
              !row.result ||
              Boolean(drafts[row.studentId])
            }

            onClick={() =>
              setDeleteId(row.result?.id ?? null)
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

  const visibleRows = records.filter(
    (row) =>
      `${row.studentName} ${row.rollNumber}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );

  const savedCount = records.filter(
    (row) => row.result !== null
  ).length;

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['Students', records.length],
            ['Results Saved', savedCount],
            ['Pending', records.length - savedCount],
            ['Passing Marks', passingMarks],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-card border p-4"
            >
              <p className="text-sm text-muted">
                {label}
              </p>

              <p className="text-2xl font-bold">
                {value}
              </p>
            </div>
          ))}
        </div>

        <input
          className={inputClass}
          aria-label="Search students"
          placeholder="Search students..."
          value={search}

          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        {invalid && (
          <p role="alert" className="text-sm text-danger">
            Enter valid marks between 0 and
            {' '}{totalMarks}.
          </p>
        )}

        {changedRows.length > 0 && (
          <p className="text-sm text-warning">
            {changedRows.length} unsaved changes.
          </p>
        )}

        <DataTable
          columns={columns}
          data={visibleRows}
          getRowId={(row) => row.studentId}
          caption="Student examination results"
          emptyMessage="No eligible students found."
        />

        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            disabled={
              busy || changedRows.length === 0
            }
            onClick={() => setDrafts({})}
          >
            Reset Changes
          </Button>

          <Button
            loading={saveMutation.isPending}
            disabled={
              busy ||
              invalid ||
              changedRows.length === 0
            }

            onClick={() => {
              void saveResults();
            }}
          >
            <Save size={16} />
            Save Results
          </Button>
        </div>

        <ConfirmationDialog
          open={Boolean(deleteId)}

          onOpenChange={(open) => {
            if (!open) setDeleteId(null);
          }}

          title="Delete Result"
          description="This will remove the saved examination result."
          confirmLabel="Delete"

          onConfirm={async () => {
            if (!deleteId) return;

            await deleteMutation.mutateAsync(
              deleteId
            );

            setDeleteId(null);
          }}
        />
      </CardContent>
    </Card>
  );
}

function ResultSession({
  examId,
  totalMarks,
  passingMarks,
}: Omit<EditorProps, 'records'>) {
  const query = useResults(examId);

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load results"

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  return (
    <ResultEditor
      examId={examId}
      totalMarks={totalMarks}
      passingMarks={passingMarks}
      records={query.data}
    />
  );
}

export default function ResultListPage() {
  const [mode, setMode] = useState<
    'results' | 'report'
  >('results');

  const [examId, setExamId] = useState('');
  const [studentId, setStudentId] = useState('');

  const optionsQuery = useResultOptions();

  const reportQuery = useReportCard(
    mode === 'report' ? studentId : ''
  );

  function changeSelection(action: () => void) {
    if (
      mode !== 'results' ||
      !examId ||
      window.confirm(
        'Change selection? Unsaved marks will be discarded.'
      )
    ) {
      action();
    }
  }

  if (optionsQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    optionsQuery.isError ||
    !optionsQuery.data
  ) {
    return (
      <ErrorState
        title="Result options unavailable"

        onRetry={() => {
          void optionsQuery.refetch();
        }}
      />
    );
  }

  const selectedExam =
    optionsQuery.data.exams.find(
      (exam) => exam.id === examId
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Result Management"
        description="Manage examination results and student report cards."
      />

      <p className="text-sm text-muted">
        Development mode — synthetic records only.
      </p>

      <div className="flex flex-wrap gap-3">
        <Button
          variant={
            mode === 'results'
              ? 'primary'
              : 'outline'
          }

          onClick={() =>
            changeSelection(() => setMode('results'))
          }
        >
          <Save size={16} />
          Marks Entry
        </Button>

        <Button
          variant={
            mode === 'report'
              ? 'primary'
              : 'outline'
          }

          onClick={() =>
            changeSelection(() => setMode('report'))
          }
        >
          <FileText size={16} />
          Report Card
        </Button>
      </div>

      {mode === 'results' ? (
        <>
          <Card>
            <CardContent className="space-y-3">
              <label htmlFor="result-exam">
                Select Completed Exam
              </label>

              <select
                id="result-exam"
                className={inputClass}
                value={examId}

                onChange={(event) => {
                  const value = event.target.value;

                  changeSelection(() =>
                    setExamId(value)
                  );
                }}
              >
                <option value="">
                  Select Examination
                </option>

                {optionsQuery.data.exams.map(
                  (exam) => (
                    <option
                      key={exam.id}
                      value={exam.id}
                    >
                      {exam.name}
                    </option>
                  )
                )}
              </select>

              {optionsQuery.data.exams.length === 0 && (
                <p className="text-sm text-muted">
                  Complete an examination before
                  entering results.
                </p>
              )}
            </CardContent>
          </Card>

          {selectedExam && (
            <ResultSession
              key={selectedExam.id}
              examId={selectedExam.id}
              totalMarks={selectedExam.totalMarks}
              passingMarks={selectedExam.passingMarks}
            />
          )}
        </>
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3">
              <label htmlFor="report-student">
                Select Student
              </label>

              <select
                id="report-student"
                className={inputClass}
                value={studentId}

                onChange={(event) =>
                  setStudentId(event.target.value)
                }
              >
                <option value="">
                  Select Student
                </option>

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
            </CardContent>
          </Card>

          {studentId && (
            reportQuery.isLoading ? (
              <PageLoader />
            ) : reportQuery.isError ||
                !reportQuery.data ? (
              <ErrorState
                title="Report card unavailable"

                onRetry={() => {
                  void reportQuery.refetch();
                }}
              />
            ) : (
              <ReportCard report={reportQuery.data} />
            )
          )}
        </>
      )}
    </div>
  );
}