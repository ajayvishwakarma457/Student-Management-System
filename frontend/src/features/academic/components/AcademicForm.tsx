import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Button,
  Card,
  CardContent,
} from '../../../components/ui';

import {
  academicFormSchema,
  type AcademicFormValues,
} from '../schemas/academic.schema';

import type {
  AcademicKind,
  AcademicOption,
} from '../types/academic.types';

interface Props {
  kind: AcademicKind;
  options: AcademicOption[];
  defaultValues?: AcademicFormValues;
  submitting?: boolean;

  onSubmit: (
    values: AcademicFormValues
  ) => Promise<void>;

  onCancel: () => void;
}

const inputClass =
  'w-full rounded-input border bg-surface px-3 py-2';

export default function AcademicForm({
  kind,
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
  } = useForm<AcademicFormValues>({
    resolver: zodResolver(academicFormSchema),

    defaultValues: defaultValues ?? {
      code: '',
      name: '',
      description: '',
      parentId: '',
      credits: 3,
    },
  });

  const busy = submitting || isSubmitting;

  const availableOptions = options.filter(
    (option) =>
      option.status === 'ACTIVE' ||
      option.id === defaultValues?.parentId
  );

  const entity =
    kind === 'courses' ? 'Course' : 'Subject';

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
                  : 'Unable to save record.',
              });
            }
          })}
        >
          <fieldset
            disabled={busy}
            className="grid gap-5 sm:grid-cols-2"
          >
            <div className="space-y-2">
              <label htmlFor="academic-code">
                {entity} Code
              </label>

              <input
                id="academic-code"
                className={inputClass}
                {...register('code')}
              />

              {errors.code && (
                <p className="text-sm text-danger">
                  {errors.code.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="academic-name">
                {entity} Name
              </label>

              <input
                id="academic-name"
                className={inputClass}
                {...register('name')}
              />

              {errors.name && (
                <p className="text-sm text-danger">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="academic-parent">
                {kind === 'courses'
                  ? 'Assign Teacher'
                  : 'Select Course'}
              </label>

              <select
                id="academic-parent"
                className={inputClass}
                {...register('parentId')}
              >
                <option value="">
                  Select an option
                </option>

                {availableOptions.map((option) => (
                  <option
                    key={option.id}
                    value={option.id}
                  >
                    {option.name}
                    {option.status === 'INACTIVE'
                      ? ' (Inactive)'
                      : ''}
                  </option>
                ))}
              </select>

              {errors.parentId && (
                <p className="text-sm text-danger">
                  {errors.parentId.message}
                </p>
              )}
            </div>

            {kind === 'subjects' && (
              <div className="space-y-2">
                <label htmlFor="academic-credits">
                  Credits
                </label>

                <input
                  id="academic-credits"
                  type="number"
                  min={1}
                  max={20}
                  className={inputClass}
                  {...register('credits', {
                    valueAsNumber: true,
                  })}
                />

                {errors.credits && (
                  <p className="text-sm text-danger">
                    {errors.credits.message}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="academic-description">
                Description
              </label>

              <textarea
                id="academic-description"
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
              {defaultValues ? 'Update' : 'Create'}
              {' '}
              {entity}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}