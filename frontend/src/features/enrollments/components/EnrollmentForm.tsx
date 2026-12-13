import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  enrollmentSchema,
  getToday,
  type EnrollmentFormValues,
} from '../schemas/enrollment.schema';

import type {
  EnrollmentOptions,
} from '../types/enrollment.types';

interface Props {
  options: EnrollmentOptions;
  defaultValues?: EnrollmentFormValues;
  submitting?: boolean;

  onSubmit: (
    values: EnrollmentFormValues
  ) => Promise<void>;

  onCancel: () => void;
}

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

export default function EnrollmentForm({
  options,
  defaultValues,
  submitting = false,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(enrollmentSchema),

    defaultValues: defaultValues ?? {
      studentId: '',
      courseId: '',
      enrollmentDate: getToday(),
      notes: '',
    },
  });

  const editing = Boolean(defaultValues);

  const busy = submitting || isSubmitting;

  const students = options.students.filter(
    (student) =>
      student.status === 'ACTIVE' ||
      student.id === defaultValues?.studentId
  );

  const courses = options.courses.filter(
    (course) =>
      course.status === 'ACTIVE' ||
      course.id === defaultValues?.courseId
  );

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
                  : 'Unable to save enrollment.',
              });
            }
          })}
        >
          <fieldset
            disabled={busy}
            className="grid gap-5 sm:grid-cols-2"
          >
            <div className="space-y-2">
              <label htmlFor="enrollment-student">
                Select Student
              </label>

              {editing ? (
                <>
                  <input
                    type="hidden"
                    {...register('studentId')}
                  />

                  <input
                    id="enrollment-student"
                    className={inputClass}
                    readOnly
                    value={
                      students.find(
                        (item) =>
                          item.id === defaultValues?.studentId
                      )?.name ?? 'Unavailable student'
                    }
                  />
                </>
              ) : (
                <select
                  id="enrollment-student"
                  className={inputClass}
                  {...register('studentId')}
                >
                  <option value="">
                    Choose student
                  </option>

                  {students.map((student) => (
                    <option
                      key={student.id}
                      value={student.id}
                    >
                      {student.name}
                    </option>
                  ))}
                </select>
              )}

              {errors.studentId && (
                <p className="text-sm text-danger">
                  {errors.studentId.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="enrollment-course">
                Select Course
              </label>

              {editing ? (
                <>
                  <input
                    type="hidden"
                    {...register('courseId')}
                  />

                  <input
                    id="enrollment-course"
                    className={inputClass}
                    readOnly
                    value={
                      courses.find(
                        (item) =>
                          item.id === defaultValues?.courseId
                      )?.name ?? 'Unavailable course'
                    }
                  />
                </>
              ) : (
                <select
                  id="enrollment-course"
                  className={inputClass}
                  {...register('courseId')}
                >
                  <option value="">
                    Choose course
                  </option>

                  {courses.map((course) => (
                    <option
                      key={course.id}
                      value={course.id}
                    >
                      {course.name}
                    </option>
                  ))}
                </select>
              )}

              {errors.courseId && (
                <p className="text-sm text-danger">
                  {errors.courseId.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="enrollment-date">
                Enrollment Date
              </label>

              <input
                id="enrollment-date"
                type="date"
                max={getToday()}
                className={inputClass}
                {...register('enrollmentDate')}
              />

              {errors.enrollmentDate && (
                <p className="text-sm text-danger">
                  {errors.enrollmentDate.message}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="enrollment-notes">
                Notes
              </label>

              <textarea
                id="enrollment-notes"
                rows={4}
                className={inputClass}
                {...register('notes')}
              />

              {errors.notes && (
                <p className="text-sm text-danger">
                  {errors.notes.message}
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
              {editing
                ? 'Update Enrollment'
                : 'Create Enrollment'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}