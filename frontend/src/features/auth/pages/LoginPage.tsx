
import { useRef, useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  GraduationCap,
  Eye,
  EyeOff,
  LoaderCircle,
} from 'lucide-react';

import { env } from '../../../config/env';

import { ApiError } from '../../../utils/api-error';

import { useAuth } from '../hooks/useAuth';

import {
  loginSchema,
  type LoginFormValues,
} from '../schemas/login.schema';

export default function LoginPage() {
  const {
    login,
    isLoggingIn,
    sessionEndReason,
    resetLogin,
  } = useAuth();

  const [showPassword, setShowPassword] =
    useState(false);

  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    reset,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),

    defaultValues: {
      email: '',
      password: '',
    },
  });

  const busy =
    isSubmitting || isLoggingIn;

  // ========================================
  // Login Form Submission
  // ========================================

  async function onSubmit(
    values: LoginFormValues
  ) {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;

    clearErrors('root');

    try {
      await login(values);

      reset();
    } catch (error: unknown) {
      setError('root', {
        message:
          error instanceof ApiError
            ? error.message
            : 'Unable to sign in.',
      });
    } finally {
      resetLogin();

      setValue('password', '');

      setShowPassword(false);

      submittingRef.current = false;
    }
  }

  // ========================================
  // Development Demo Accounts
  // ========================================

  function fillDemoAccount(email: string) {
    if (
      !env.IS_DEVELOPMENT ||
      !env.ENABLE_MOCK_AUTH
    ) {
      return;
    }

    clearErrors();

    setValue('email', email, {
      shouldValidate: true,
    });

    setValue('password', 'Demo@123', {
      shouldValidate: true,
    });
  }

  // ========================================
  // Login Page UI
  // ========================================

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">

      <section className="w-full max-w-md rounded-card border bg-surface p-8 shadow-card">

        <GraduationCap
          className="mx-auto mb-4 size-12 text-primary-600"
        />

        <h1 className="text-center text-2xl font-bold">
          Student Management System
        </h1>

        <p className="mt-2 text-center text-sm text-muted">
          Sign in to your account
        </p>

        {/* Session Expiration Message */}

        {sessionEndReason === 'expired' && (
          <div
            role="alert"
            className="mt-5 rounded-button border border-warning p-3 text-sm text-warning"
          >
            Your session has expired.
            Please sign in again.
          </div>
        )}

        {/* Login Form - Available in Both Modes */}

        <form
  noValidate
  onSubmit={(event) => {
    void handleSubmit(onSubmit)(event);
  }}
  className="mt-8 space-y-5"
>

          {/* Email Field */}

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="username"
              disabled={busy}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email
                  ? 'email-error'
                  : undefined
              }
              placeholder="Enter your email"
              {...register('email')}
              className="w-full rounded-input border bg-background px-4 py-3"
            />

            {errors.email && (
              <p
                id="email-error"
                className="mt-1 text-sm text-danger"
              >
                {errors.email.message}
              </p>
            )}
          </div>

          {/* Password Field */}

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium"
            >
              Password
            </label>

            <div className="relative">

              <input
                id="password"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                autoComplete="current-password"
                disabled={busy}
                aria-invalid={
                  Boolean(errors.password)
                }
                aria-describedby={
                  errors.password
                    ? 'password-error'
                    : undefined
                }
                placeholder="Enter your password"
                {...register('password')}
                className="w-full rounded-input border bg-background px-4 py-3 pr-12"
              />

              <button
                type="button"
                disabled={busy}
                aria-label={
                  showPassword
                    ? 'Hide password'
                    : 'Show password'
                }
                onClick={() =>
                  setShowPassword(
                    (value) => !value
                  )
                }
                className="absolute inset-y-0 right-3 flex items-center text-muted"
              >
                {showPassword
                  ? <EyeOff size={18} />
                  : <Eye size={18} />
                }
              </button>

            </div>

            {errors.password && (
              <p
                id="password-error"
                className="mt-1 text-sm text-danger"
              >
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Authentication Error */}

          {errors.root?.message && (
            <p
              role="alert"
              className="rounded-button border border-danger p-3 text-sm text-danger"
            >
              {errors.root.message}
            </p>
          )}

          {/* Login Button */}

          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="flex w-full items-center justify-center gap-2 rounded-button bg-primary-600 px-4 py-3 font-medium text-white"
          >
            {busy && (
              <LoaderCircle
                className="size-5 animate-spin"
                aria-hidden="true"
              />
            )}

            {busy
              ? 'Signing in...'
              : 'Sign In'}
          </button>

        </form>

        {/* Demo Accounts - Development Mock Mode Only */}

        {env.IS_DEVELOPMENT &&
          env.ENABLE_MOCK_AUTH && (
            <div className="mt-6 border-t pt-6">

              <p className="mb-3 text-sm font-medium">
                Development demo accounts
              </p>

              <div className="grid grid-cols-3 gap-2">

                {[
                  'admin',
                  'teacher',
                  'student',
                ].map((role) => (
                  <button
                    key={role}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      fillDemoAccount(
                        `${role}@example.com`
                      )
                    }
                    className="rounded-button border px-3 py-2 text-sm capitalize hover:bg-background"
                  >
                    {role}
                  </button>
                ))}

              </div>

              <p className="mt-3 text-xs text-muted">
                Demo accounts are available only
                in development mode.
              </p>

            </div>
          )}

      </section>

    </main>
  );
}
