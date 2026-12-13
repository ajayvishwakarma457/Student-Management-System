import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  teacherSchema,
  type TeacherFormValues,
} from '../schemas/teacher.schema';

interface Props {
  defaultValues?: TeacherFormValues;

  submitting?: boolean;

  onSubmit: (
    values: TeacherFormValues
  ) => Promise<void>;

  onCancel: () => void;
}

const fields = [
  {
    name: 'employeeCode',
    label: 'Employee Code',
    type: 'text',
  },
  {
    name: 'firstName',
    label: 'First Name',
    type: 'text',
  },
  {
    name: 'lastName',
    label: 'Last Name',
    type: 'text',
  },
  {
    name: 'email',
    label: 'Email Address',
    type: 'email',
  },
  {
    name: 'phone',
    label: 'Phone Number',
    type: 'tel',
  },
  {
    name: 'qualification',
    label: 'Qualification',
    type: 'text',
  },
  {
    name: 'specialization',
    label: 'Specialization',
    type: 'text',
  },
] as const;

export default function TeacherForm({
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
  } = useForm<TeacherFormValues>({
    resolver: zodResolver(teacherSchema),

    defaultValues: defaultValues ?? {
      employeeCode: '',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      qualification: '',
      specialization: '',
    },
  });

  const busy = submitting || isSubmitting;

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
                  : 'Unable to save teacher.',
              });
            }
          })}
        >
          <fieldset
            disabled={busy}
            className="grid gap-5 sm:grid-cols-2"
          >
            {fields.map((field) => (
              <div
                key={field.name}
                className="space-y-2"
              >
                <label
                  htmlFor={field.name}
                  className="text-sm font-medium"
                >
                  {field.label}
                </label>

                <input
                  id={field.name}
                  type={field.type}
                  className="w-full rounded-input border bg-surface px-3 py-2"
                  aria-invalid={
                    Boolean(errors[field.name])
                  }
                  aria-describedby={
                    errors[field.name]
                      ? `${field.name}-error`
                      : undefined
                  }
                  {...register(field.name)}
                />

                {errors[field.name] && (
                  <p
                    id={`${field.name}-error`}
                    className="text-sm text-danger"
                  >
                    {errors[field.name]?.message}
                  </p>
                )}
              </div>
            ))}
          </fieldset>

          {errors.root && (
            <p
              role="alert"
              className="text-sm text-danger"
            >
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
                ? 'Update Teacher'
                : 'Create Teacher'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}