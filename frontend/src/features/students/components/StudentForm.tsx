import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  studentSchema,
  type StudentFormValues,
} from '../schemas/student.schema';

interface Props {
  defaultValues?: StudentFormValues;
  submitting?: boolean;
  onSubmit: (values: StudentFormValues) => Promise<void>;
  onCancel: () => void;
}

const fields = [
  { name: 'firstName', label: 'First Name', type: 'text' },
  { name: 'lastName', label: 'Last Name', type: 'text' },
  { name: 'email', label: 'Email Address', type: 'email' },
  { name: 'rollNumber', label: 'Roll Number', type: 'text' },
] as const;

export default function StudentForm({
  defaultValues,
  submitting = false,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: defaultValues ?? {
      firstName: '',
      lastName: '',
      email: '',
      rollNumber: '',
    },
  });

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
                  : 'Unable to save student.',
              });
            }
          })}
        >
          <fieldset
            disabled={submitting}
            className="grid gap-5 sm:grid-cols-2"
          >
            {fields.map((field) => (
              <div key={field.name} className="space-y-2">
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
                  aria-invalid={Boolean(errors[field.name])}
                  {...register(field.name)}
                />

                {errors[field.name] && (
                  <p className="text-sm text-danger">
                    {errors[field.name]?.message}
                  </p>
                )}
              </div>
            ))}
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
              disabled={submitting}
              onClick={onCancel}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              loading={submitting}
              disabled={submitting}
            >
              {defaultValues
                ? 'Update Student'
                : 'Create Student'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}