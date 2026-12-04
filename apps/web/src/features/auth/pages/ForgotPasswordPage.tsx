import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@bitone/shared';
import { useForm } from 'react-hook-form';
import { Button, FieldError, FieldLabel, Input } from '../../../components/ui';
import { ApiClientError } from '../../../lib/api-client';
import { AuthLayout } from '../components/AuthLayout';
import { useForgotPasswordMutation } from '../hooks';

export interface ForgotPasswordPageProps {
  onNavigate: (path: string) => void;
}

export function ForgotPasswordPage({ onNavigate }: ForgotPasswordPageProps) {
  const forgotMutation = useForgotPasswordMutation();
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    try {
      const res = await forgotMutation.mutateAsync(values);
      setSubmittedMessage(res.data.message);
    } catch {
      // Handled via forgotMutation.error
    }
  };

  const serverError =
    forgotMutation.error instanceof ApiClientError
      ? forgotMutation.error.message
      : forgotMutation.error
        ? 'Unable to process request. Please try again.'
        : null;

  return (
    <AuthLayout
      title="Forgot password"
      subtitle="Enter your email address and we will send password reset instructions if an account exists."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-sm text-[var(--status-danger-fg)]"
          >
            {serverError}
          </div>
        ) : null}

        {submittedMessage ? (
          <div
            role="status"
            className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-sm text-[var(--status-success-fg)]"
          >
            {submittedMessage}
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            className="mt-1.5"
          />
          <FieldError message={errors.email?.message} />
        </div>

        <Button
          type="submit"
          loading={isSubmitting || forgotMutation.isPending}
          className="w-full"
        >
          {forgotMutation.isPending ? 'Sending...' : 'Send reset link'}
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
