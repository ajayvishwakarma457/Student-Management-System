import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address')
    .max(254),

  password: z
    .string()
    .min(1, 'Password is required')
    .max(72, 'Password is too long')
    .refine(
      (value) => Buffer.byteLength(value, 'utf8') <= 72,
      'Password must not exceed 72 bytes'
    ),
}).strict();

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string()
    .min(1, 'Refresh token is required')
    .max(4096),
}).strict();


export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(4096),
}).strict();

export const logoutSchema = refreshTokenSchema;

export type LoginRequest = z.infer<typeof loginSchema>;

export type RefreshTokenRequest = z.infer<
  typeof refreshTokenSchema
>;

export type LogoutRequest = z.infer<typeof logoutSchema>;
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72)
    .refine(value => Buffer.byteLength(value, 'utf8') <= 72),
  newPassword: z.string().min(12).max(72)
    .refine(value => Buffer.byteLength(value, 'utf8') <= 72),
}).strict().refine(
  value => value.currentPassword !== value.newPassword,
  { message: 'New password must differ from current password', path: ['newPassword'] }
);

export const browserRefreshSchema = z
  .object({})
  .strict()
  .optional();
