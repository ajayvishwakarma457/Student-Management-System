import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  examSchema,
  getExamToday,
  type ExamFormValues,
} from '../schemas/exam.schema';

import type {
  ExamOptions,
} from '../types/exam.types';

interface Props {
  options: ExamOptions;
  defaultValues?: ExamFormValues;
  submitting?: boolean;

  onSubmit: (
    values: ExamFormValues
  ) => Promise<void>;

  onCancel: () => void;
}

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

export default function ExamForm({
  options,
  defaultValues,
  submitting = false,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),

    defaultValues: defaultValues ?? {
      name: '',
      courseId: '',
      subjectId: '',
      type: 'MIDTERM',
      examDate: getExamToday(),
      startTime: '10:00',
      duration: 120,
      totalMarks: 100,
      passingMarks: 40,
      description: '',
    },
  });

  const courseId = useWatch({
    control,
    name: 'courseId',
  });

  const subjects = options.subjects.filter(
    (subject) => subject.courseId === courseId
  );

  const busy = submitting || isSubmitting;

  const fields = [
    {
      name: 'name',
      label: 'Exam Name',
      type: 'text',
    },
    {
      name: 'examDate',
      label: 'Exam Date (IST)',
      type: 'date',
    },
    {
      name: 'startTime',
      label: 'Start Time (IST)',
      type: 'time',
    },
    {
      name: 'duration',
      label: 'Duration (Minutes)',
      type: 'number',
    },
    {
      name: 'totalMarks',
      label: 'Total Marks',
      type: 'number',
    },
    {
      name: 'passingMarks',
      label: 'Passing Marks',
      type: 'number',
    },
  ] as const;

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          className="space-y-6"

          onSubmit={handleSubmit(async (values) => {
            try {
              await onSubmit(values);
            } catch (error) {
              setError('root', {
                message: error instanceof Error
                  ? error.message
                  : 'Unable to save examination.',
              });
            }
          })}
        >
          <fieldset
            disabled={busy}
            className="grid gap-5 sm:grid-cols-2"
          >
            <div className="space-y-2">
              <label htmlFor="exam-course">
                Course
              </label>

              <select
                id="exam-course"
                className={inputClass}

                {...register('courseId', {
                  onChange: () => {
                    setValue('subjectId', '', {
                      shouldValidate: true,
                    });
                  },
                })}
              >
                <option value="">
                  Select Course
                </option>

                {options.courses.map((course) => (
                  <option
                    key={course.id}
                    value={course.id}
                  >
                    {course.name}
                  </option>
                ))}
              </select>

              {errors.courseId && (
                <p className="text-sm text-danger">
                  {errors.courseId.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="exam-subject">
                Subject
              </label>

              <select
                id="exam-subject"
                className={inputClass}
                disabled={!courseId}
                {...register('subjectId')}
              >
                <option value="">
                  Select Subject
                </option>

                {subjects.map((subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                  >
                    {subject.name}
                  </option>
                ))}
              </select>

              {errors.subjectId && (
                <p className="text-sm text-danger">
                  {errors.subjectId.message}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="exam-type">
                Exam Type
              </label>

              <select
                id="exam-type"
                className={inputClass}
                {...register('type')}
              >
                <option value="MIDTERM">
                  Midterm
                </option>

                <option value="FINAL">
                  Final
                </option>

                <option value="UNIT_TEST">
                  Unit Test
                </option>

                <option value="PRACTICAL">
                  Practical
                </option>
              </select>
            </div>

            {fields.map((field) => (
              <div
                key={field.name}
                className="space-y-2"
              >
                <label htmlFor={`exam-${field.name}`}>
                  {field.label}
                </label>

                <input
                  id={`exam-${field.name}`}
                  type={field.type}
                  className={inputClass}

                  min={
                    field.type === 'date'
                      ? getExamToday()
                      : field.type === 'number'
                        ? 1
                        : undefined
                  }

                  aria-invalid={
                    Boolean(errors[field.name])
                  }

                  {...register(field.name, {
                    valueAsNumber:
                      field.type === 'number',
                  })}
                />

                {errors[field.name] && (
                  <p className="text-sm text-danger">
                    {errors[field.name]?.message}
                  </p>
                )}
              </div>
            ))}

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="exam-description">
                Description
              </label>

              <textarea
                id="exam-description"
                rows={4}
                className={inputClass}
                {...register('description')}
              />

              {errors.description && (
                <p className="text-sm text-danger">
                  {errors.description.message}
                </p>
              )}
            </div>
          </fieldset>

          {errors.root && (
            <p role="alert" className="text-danger">
              {errors.root.message}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t pt-5">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onCancel}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              loading={busy}
              disabled={busy}
            >
              {defaultValues
                ? 'Update Exam'
                : 'Create Exam'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}