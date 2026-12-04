import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordFormSchema, type ResetPasswordFormInput } from '@bitone/shared';
import { useForm } from 'react-hook-form';
import { Button, FieldError, FieldLabel, Input } from '../../../components/ui';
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
            className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-sm text-[var(--status-danger-fg)]"
          >
            {serverError}
          </div>
        ) : null}

        {successMessage ? (
          <div
            role="status"
            className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-sm text-[var(--status-success-fg)]"
          >
            {successMessage}
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="reset-token">Reset token</FieldLabel>
          <Input
            id="reset-token"
            type="text"
            {...register('token')}
            aria-invalid={Boolean(errors.token)}
            className="mt-1.5"
          />
          <FieldError message={errors.token?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="reset-password">New password</FieldLabel>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            aria-invalid={Boolean(errors.newPassword)}
            className="mt-1.5"
          />
          <FieldError message={errors.newPassword?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="reset-confirm-password">Confirm new password</FieldLabel>
          <Input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
            aria-invalid={Boolean(errors.confirmPassword)}
            className="mt-1.5"
          />
          <FieldError message={errors.confirmPassword?.message} />
        </div>

        <Button
          type="submit"
          loading={isSubmitting || resetMutation.isPending}
          className="w-full"
        >
          {resetMutation.isPending ? 'Resetting...' : 'Reset password'}
        </Button>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
          >
            Back to Sign in
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
