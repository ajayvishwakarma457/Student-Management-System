import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  studentProfileSchema,
  type StudentProfileFormValues,
} from '../schemas/student-profile.schema';

interface Props {
  defaultValues?: StudentProfileFormValues;
  submitting?: boolean;
  onSubmit: (
    values: StudentProfileFormValues
  ) => Promise<void>;
  onCancel: () => void;
}

const fields = [
  {
    name: 'dateOfBirth',
    label: 'Date of Birth',
    type: 'date',
  },
  {
    name: 'phone',
    label: 'Phone Number',
    type: 'tel',
  },
  {
    name: 'guardianName',
    label: 'Guardian Name',
    type: 'text',
  },
  {
    name: 'guardianPhone',
    label: 'Guardian Phone',
    type: 'tel',
  },
] as const;

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

export default function StudentProfileForm({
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
  } = useForm<StudentProfileFormValues>({
    resolver: zodResolver(studentProfileSchema),

    defaultValues: defaultValues ?? {
      dateOfBirth: '',
      gender: 'UNDISCLOSED',
      phone: '',
      address: '',
      guardianName: '',
      guardianPhone: '',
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
                  : 'Unable to save profile.',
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
                  className={inputClass}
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

            <div className="space-y-2">
              <label htmlFor="gender">Gender</label>

              <select
                id="gender"
                className={inputClass}
                {...register('gender')}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="UNDISCLOSED">
                  Prefer not to say
                </option>
              </select>

              {errors.gender && (
                <p className="text-sm text-danger">
                  {errors.gender.message}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="address">Address</label>

              <textarea
                id="address"
                rows={4}
                className={inputClass}
                {...register('address')}
              />

              {errors.address && (
                <p className="text-sm text-danger">
                  {errors.address.message}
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
              Save Profile
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}