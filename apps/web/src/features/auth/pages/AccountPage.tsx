import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordFormSchema,
  updateProfileSchema,
  type ChangePasswordFormInput,
  type UpdateProfileInput,
} from '@bitone/shared';
import { useForm } from 'react-hook-form';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  FieldError,
  FieldLabel,
  FormSection,
  Input,
  PageHeader,
} from '../../../components/ui';
import { ApiClientError } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import {
  useChangePasswordMutation,
  useLogoutAllMutation,
  useRevokeSessionMutation,
  useSessionsQuery,
  useUpdateProfileMutation,
} from '../hooks';

export interface AccountPageProps {
  onNavigate: (path: string) => void;
}

export function AccountPage({ onNavigate }: AccountPageProps) {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useUpdateProfileMutation();
  const changePassword = useChangePasswordMutation();
  const logoutAll = useLogoutAllMutation();
  const sessionsQuery = useSessionsQuery();
  const revokeSession = useRevokeSessionMutation();

  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { displayName: user?.displayName ?? '' },
  });

  const passwordForm = useForm<ChangePasswordFormInput>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const handleProfileSubmit = async (values: UpdateProfileInput) => {
    setProfileMessage(null);
    try {
      await updateProfile.mutateAsync(values);
      setProfileMessage('Profile updated.');
    } catch {
      // Handled via updateProfile.error
    }
  };

  const handlePasswordSubmit = async (values: ChangePasswordFormInput) => {
    setPasswordMessage(null);
    try {
      const res = await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setPasswordMessage(res.data.message);
      passwordForm.reset();
    } catch {
      // Handled via changePassword.error
    }
  };

  const handleLogoutAll = async () => {
    await logoutAll.mutateAsync();
    setConfirmLogoutAll(false);
    onNavigate('/login');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Account & Security"
        description={user?.email ?? undefined}
        breadcrumbs={[
          { label: 'Home', onClick: () => onNavigate('/') },
          { label: 'Account & Security' },
        ]}
      />

      <FormSection
        title="Global Profile"
        description="Your display name across all BITone workspaces."
      >
        <form
          onSubmit={profileForm.handleSubmit(handleProfileSubmit)}
          className="space-y-4"
          noValidate
        >
          {profileMessage ? (
            <p
              className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs font-medium text-[var(--status-success-fg)]"
              role="status"
            >
              {profileMessage}
            </p>
          ) : null}
          {updateProfile.error instanceof ApiClientError ? (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {updateProfile.error.message}
            </p>
          ) : null}
          <div>
            <FieldLabel htmlFor="account-display-name" required>
              Display name
            </FieldLabel>
            <Input
              id="account-display-name"
              type="text"
              {...profileForm.register('displayName')}
              className="mt-1.5"
            />
            <FieldError message={profileForm.formState.errors.displayName?.message} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={updateProfile.isPending}>
              {updateProfile.isPending ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>
      </FormSection>

      <FormSection title="Change Password" description="Update your account password.">
        <form
          onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
          className="space-y-4"
          noValidate
        >
          {passwordMessage ? (
            <p
              className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs font-medium text-[var(--status-success-fg)]"
              role="status"
            >
              {passwordMessage}
            </p>
          ) : null}
          {changePassword.error instanceof ApiClientError ? (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {changePassword.error.message}
            </p>
          ) : null}
          <div>
            <FieldLabel htmlFor="current-password" required>
              Current password
            </FieldLabel>
            <Input
              id="current-password"
              type="password"
              {...passwordForm.register('currentPassword')}
              className="mt-1.5"
            />
            <FieldError message={passwordForm.formState.errors.currentPassword?.message} />
          </div>
          <div>
            <FieldLabel htmlFor="new-password" required>
              New password
            </FieldLabel>
            <Input
              id="new-password"
              type="password"
              {...passwordForm.register('newPassword')}
              className="mt-1.5"
            />
            <FieldError message={passwordForm.formState.errors.newPassword?.message} />
          </div>
          <div>
            <FieldLabel htmlFor="confirm-new-password" required>
              Confirm new password
            </FieldLabel>
            <Input
              id="confirm-new-password"
              type="password"
              {...passwordForm.register('confirmPassword')}
              className="mt-1.5"
            />
            <FieldError message={passwordForm.formState.errors.confirmPassword?.message} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={changePassword.isPending}>
              {changePassword.isPending ? 'Updating...' : 'Update password'}
            </Button>
          </div>
        </form>
      </FormSection>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>Manage devices currently signed in to your account.</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-[var(--status-danger-fg)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)]"
            loading={logoutAll.isPending}
            onClick={() => setConfirmLogoutAll(true)}
          >
            Sign out all devices
          </Button>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {sessionsQuery.isLoading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading sessions...</p>
          ) : null}
          {sessionsQuery.data?.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3.5 py-2.5 text-sm"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {session.clientType.toUpperCase()}
                  </span>
                  {session.isCurrent ? <Badge variant="brand">Current</Badge> : null}
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Last used: {new Date(session.lastUsedAt).toLocaleString()}
                </p>
              </div>
              {!session.isCurrent ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={revokeSession.isPending}
                  onClick={() => revokeSession.mutate(session.id)}
                >
                  Revoke
                </Button>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmLogoutAll}
        title="Sign out all devices"
        description="This will revoke all active sessions across web and mobile, including your current session."
        confirmLabel="Sign out all"
        loading={logoutAll.isPending}
        onCancel={() => setConfirmLogoutAll(false)}
        onConfirm={() => void handleLogoutAll()}
      />
    </div>
  );
}
