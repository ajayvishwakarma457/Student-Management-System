import { z } from 'zod';

const MAX_PASSWORD_LENGTH = 72;
const MIN_NEW_PASSWORD_LENGTH = 12;

// Browser equivalent of Buffer.byteLength(password, 'utf8') on the server.
// Do not trim or normalize passwords: the exact characters are credentials.
function fitsUtf8Limit(value: string): boolean {
  return new TextEncoder().encode(value).byteLength <= MAX_PASSWORD_LENGTH;
}

const currentPasswordSchema = z
  .string()
  .min(1, 'Current password is required.')
  .max(MAX_PASSWORD_LENGTH, 'Current password must not exceed 72 characters.')
  .refine(fitsUtf8Limit, 'Current password must not exceed 72 UTF-8 bytes.');

const newPasswordSchema = z
  .string()
  .min(MIN_NEW_PASSWORD_LENGTH, 'New password must be at least 12 characters.')
  .max(MAX_PASSWORD_LENGTH, 'New password must not exceed 72 characters.')
  .refine(fitsUtf8Limit, 'New password must not exceed 72 UTF-8 bytes.');

export const changePasswordSchema = z
  .object({
    currentPassword: currentPasswordSchema,
    newPassword: newPasswordSchema,
    confirmPassword: z
      .string()
      .min(1, 'Confirm your new password.')
      .max(MAX_PASSWORD_LENGTH, 'Confirmation must not exceed 72 characters.')
      .refine(fitsUtf8Limit, 'Confirmation must not exceed 72 UTF-8 bytes.'),
  })
  .strict()
  .superRefine((values, ctx) => {
    if (
      values.currentPassword.length > 0 &&
      values.currentPassword === values.newPassword
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['newPassword'],
        message: 'New password must differ from current password.',
      });
    }

    if (
      values.confirmPassword.length > 0 &&
      values.confirmPassword !== values.newPassword
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Passwords do not match.',
      });
    }
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
