import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  userSchema,
  type UserFormValues,
} from '../schemas/user.schema';

interface UserFormProps {
  defaultValues?: UserFormValues;
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (
    values: UserFormValues
  ) => Promise<void>;
  onCancel: () => void;
}

const fieldClassName =
  'w-full rounded-input border bg-surface px-3 py-2 text-sm outline-none focus:border-primary-500';

export default function UserForm({
  defaultValues,
  submitting = false,
  submitLabel = 'Save User',
  onSubmit,
  onCancel,
}: UserFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),

    defaultValues: defaultValues ?? {
      name: '',
      email: '',
      role: 'STUDENT',
    },
  });

  async function submit(values: UserFormValues) {
    try {
      await onSubmit(values);
    } catch (error) {
      setError('root', {
        message:
          error instanceof Error
            ? error.message
            : 'Unable to save user.',
      });
    }
  }

  return (
    <Card>
      <CardContent>
        <form
          onSubmit={handleSubmit(submit)}
          noValidate
          className="max-w-2xl space-y-5"
        >
          <fieldset
            disabled={submitting}
            className="space-y-5"
          >
            <div className="space-y-2">
              <label
                htmlFor="user-name"
                className="text-sm font-medium"
              >
                Full Name
              </label>

              <input
                id="user-name"
                placeholder="Enter full name"
                className={fieldClassName}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'name-error' : undefined
                }
                {...register('name')}
              />

              {errors.name && (
                <p id="name-error" className="text-sm text-danger">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="user-email"
                className="text-sm font-medium"
              >
                Email Address
              </label>

              <input
                id="user-email"
                type="email"
                placeholder="user@example.com"
                className={fieldClassName}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? 'email-error' : undefined
                }
                {...register('email')}
              />

              {errors.email && (
                <p id="email-error" className="text-sm text-danger">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="user-role"
                className="text-sm font-medium"
              >
                Role
              </label>

              <select
                id="user-role"
                className={fieldClassName}
                aria-invalid={Boolean(errors.role)}
                {...register('role')}
              >
                <option value="ADMIN">
                  Administrator
                </option>

                <option value="TEACHER">
                  Teacher
                </option>

                <option value="STUDENT">
                  Student
                </option>
              </select>

              {errors.role && (
                <p className="text-sm text-danger">
                  {errors.role.message}
                </p>
              )}
            </div>
          </fieldset>

          {errors.root && (
            <p role="alert" className="text-sm text-danger">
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
              {submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}