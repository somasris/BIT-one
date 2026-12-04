import { zodResolver } from '@hookform/resolvers/zod';
import { registerFormSchema, type RegisterFormInput } from '@bitone/shared';
import { useForm } from 'react-hook-form';
import { Button, FieldError, FieldLabel, Input } from '../../../components/ui';
import { ApiClientError } from '../../../lib/api-client';
import { AuthLayout } from '../components/AuthLayout';
import { useRegisterMutation } from '../hooks';

export interface RegisterPageProps {
  onNavigate: (path: string) => void;
}

export function RegisterPage({ onNavigate }: RegisterPageProps) {
  const registerMutation = useRegisterMutation();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { displayName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: RegisterFormInput) => {
    try {
      await registerMutation.mutateAsync({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
      });
      onNavigate('/');
    } catch {
      // Handled via registerMutation.error
    }
  };

  const serverError =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error
        ? 'Unable to create account. Please try again.'
        : null;

  return (
    <AuthLayout title="Create account" subtitle="Create your global BITone identity.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-sm text-[var(--status-danger-fg)]"
          >
            {serverError}
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="register-name">Display name</FieldLabel>
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            {...register('displayName')}
            aria-invalid={Boolean(errors.displayName)}
            className="mt-1.5"
          />
          <FieldError message={errors.displayName?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="register-email">Email</FieldLabel>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            className="mt-1.5"
          />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="register-password">Password</FieldLabel>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            {...register('password')}
            aria-invalid={Boolean(errors.password)}
            className="mt-1.5"
          />
          <FieldError message={errors.password?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="register-confirm-password">Confirm password</FieldLabel>
          <Input
            id="register-confirm-password"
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
          loading={isSubmitting || registerMutation.isPending}
          className="w-full"
        >
          {registerMutation.isPending ? 'Creating account...' : 'Create account'}
        </Button>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
