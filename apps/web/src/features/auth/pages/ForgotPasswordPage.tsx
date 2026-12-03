import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@bitone/shared';
import { useForm } from 'react-hook-form';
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
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {serverError}
          </div>
        ) : null}

        {submittedMessage ? (
          <div
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {submittedMessage}
          </div>
        ) : null}

        <div>
          <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
          />
          {errors.email ? (
            <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || forgotMutation.isPending}
          className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {forgotMutation.isPending ? 'Sending...' : 'Send reset link'}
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
