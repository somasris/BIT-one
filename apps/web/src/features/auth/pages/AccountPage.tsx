import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordFormSchema,
  updateProfileSchema,
  type ChangePasswordFormInput,
  type UpdateProfileInput,
} from '@bitone/shared';
import { useForm } from 'react-hook-form';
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
    onNavigate('/login');
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Account &amp; Security</h1>
            <p className="text-sm text-slate-600">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Back Home
          </button>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Global Profile</h2>
          <form
            onSubmit={profileForm.handleSubmit(handleProfileSubmit)}
            className="mt-4 space-y-3"
            noValidate
          >
            {profileMessage ? (
              <p className="text-sm text-emerald-700" role="status">
                {profileMessage}
              </p>
            ) : null}
            {updateProfile.error instanceof ApiClientError ? (
              <p className="text-sm text-red-600" role="alert">
                {updateProfile.error.message}
              </p>
            ) : null}
            <div>
              <label htmlFor="account-display-name" className="block text-sm font-medium">
                Display name
              </label>
              <input
                id="account-display-name"
                type="text"
                {...profileForm.register('displayName')}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {profileForm.formState.errors.displayName ? (
                <p className="mt-1 text-xs text-red-600">
                  {profileForm.formState.errors.displayName.message}
                </p>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={updateProfile.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {updateProfile.isPending ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Change Password</h2>
          <form
            onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
            className="mt-4 space-y-3"
            noValidate
          >
            {passwordMessage ? (
              <p className="text-sm text-emerald-700" role="status">
                {passwordMessage}
              </p>
            ) : null}
            {changePassword.error instanceof ApiClientError ? (
              <p className="text-sm text-red-600" role="alert">
                {changePassword.error.message}
              </p>
            ) : null}
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                {...passwordForm.register('currentPassword')}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {passwordForm.formState.errors.currentPassword ? (
                <p className="mt-1 text-xs text-red-600">
                  {passwordForm.formState.errors.currentPassword.message}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                {...passwordForm.register('newPassword')}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {passwordForm.formState.errors.newPassword ? (
                <p className="mt-1 text-xs text-red-600">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="block text-sm font-medium">
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                {...passwordForm.register('confirmPassword')}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {passwordForm.formState.errors.confirmPassword ? (
                <p className="mt-1 text-xs text-red-600">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={changePassword.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {changePassword.isPending ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold">Active Sessions</h2>
            <button
              type="button"
              onClick={handleLogoutAll}
              disabled={logoutAll.isPending}
              className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              Sign out all devices
            </button>
          </div>

          <div className="mt-4 space-y-2">
            {sessionsQuery.isLoading ? (
              <p className="text-sm text-slate-500">Loading sessions...</p>
            ) : null}
            {sessionsQuery.data?.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {session.clientType.toUpperCase()} {session.isCurrent ? '(Current)' : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    Last used: {new Date(session.lastUsedAt).toLocaleString()}
                  </p>
                </div>
                {!session.isCurrent ? (
                  <button
                    type="button"
                    onClick={() => revokeSession.mutate(session.id)}
                    disabled={revokeSession.isPending}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Revoke
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
