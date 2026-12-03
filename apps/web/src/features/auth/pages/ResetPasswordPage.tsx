import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordFormSchema, type ResetPasswordFormInput } from '@bitone/shared';
import { useForm } from 'react-hook-form';
import { ApiClientError } from '../../../lib/api-client';
import { AuthLayout } from '../components/AuthLayout';
import { useResetPasswordMutation } from '../hooks';

export interface ResetPasswordPageProps {
  onNavigate: (path: string) => void;
}

export function ResetPasswordPage({ onNavigate }: ResetPasswordPageProps) {
  const resetMutation = useResetPasswordMutation();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const tokenFromUrl = new URLSearchParams(window.location.search).get('token') ?? '';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormInput>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { token: tokenFromUrl, newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormInput) => {
    try {
      const res = await resetMutation.mutateAsync({
        token: values.token,
        newPassword: values.newPassword,
      });
      setSuccessMessage(res.data.message);
    } catch {
      // Handled via resetMutation.error
    }
  };

  const serverError =
    resetMutation.error instanceof ApiClientError
      ? resetMutation.error.message
      : resetMutation.error
        ? 'Unable to reset password. Please try again.'
        : null;

  return (
    <AuthLayout title="Reset password" subtitle="Choose a new password for your BITone account.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {serverError}
          </div>
        ) : null}

        {successMessage ? (
          <div
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        ) : null}

        <div>
          <label htmlFor="reset-token" className="block text-sm font-medium text-slate-700">
            Reset token
          </label>
          <input
            id="reset-token"
            type="text"
            {...register('token')}
            aria-invalid={Boolean(errors.token)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
          />
          {errors.token ? (
            <p className="mt-1 text-xs text-red-600">{errors.token.message}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reset-password" className="block text-sm font-medium text-slate-700">
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            aria-invalid={Boolean(errors.newPassword)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
          />
          {errors.newPassword ? (
            <p className="mt-1 text-xs text-red-600">{errors.newPassword.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="block text-sm font-medium text-slate-700"
          >
            Confirm new password
          </label>
          <input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
            aria-invalid={Boolean(errors.confirmPassword)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
          />
          {errors.confirmPassword ? (
            <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || resetMutation.isPending}
          className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {resetMutation.isPending ? 'Resetting password...' : 'Reset password'}
        </button>

        <p className="text-center text-sm text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-medium text-slate-900 hover:underline"
          >
            Back to Sign in
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
