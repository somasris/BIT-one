import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { updateMemberProfileSchema, type UpdateMemberProfileInput } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { useHasPermission } from '../../rbac/hooks';
import { useMemberResponsibilitiesQuery } from '../../responsibilities/hooks';
import { usePersonProfileQuery, useUpdatePersonProfileMutation } from '../hooks';

export interface MemberProfilePageProps {
  workspaceId: string;
  membershipId: string;
  onNavigate: (path: string) => void;
}

export function MemberProfilePage({
  workspaceId,
  membershipId,
  onNavigate,
}: MemberProfilePageProps) {
  const currentUser = useAuthStore((s) => s.user);
  const [isEditing, setIsEditing] = useState(false);

  const profileQuery = usePersonProfileQuery(workspaceId, membershipId);
  const responsibilitiesQuery = useMemberResponsibilitiesQuery(workspaceId, membershipId);
  const updateMutation = useUpdatePersonProfileMutation(workspaceId, membershipId);

  const canUpdateAny = useHasPermission('user:update', 'workspace', workspaceId);
  const canManageMembers = useHasPermission('workspace:manage_members', 'workspace', workspaceId);

  const form = useForm<UpdateMemberProfileInput>({
    resolver: zodResolver(updateMemberProfileSchema),
    defaultValues: {
      jobTitle: '',
      department: '',
      location: '',
      bio: '',
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      form.reset({
        jobTitle: profileQuery.data.jobTitle ?? '',
        department: profileQuery.data.department ?? '',
        location: profileQuery.data.location ?? '',
        bio: profileQuery.data.bio ?? '',
      });
    }
  }, [profileQuery.data, form]);

  if (profileQuery.isLoading) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <LoadingState label="Loading member profile..." />
      </main>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <ErrorState
          title="Unable to load member profile"
          message={
            profileQuery.isError
              ? getErrorMessage(profileQuery.error)
              : 'Member not found or access denied.'
          }
          onRetry={() => onNavigate(`/workspaces/${workspaceId}/people`)}
        />
      </main>
    );
  }

  const profile = profileQuery.data;
  const isSelf = profile.userId === currentUser?.id;
  const canEdit = isSelf || canUpdateAny || canManageMembers;

  const onSubmit = form.handleSubmit(async (values) => {
    await updateMutation.mutateAsync(values);
    setIsEditing(false);
  });

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{profile.displayName}</h1>
          <p className="text-sm text-slate-600">{profile.email}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to People
          </button>
          {canEdit && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Edit Profile
            </button>
          )}
        </div>
      </div>

      {isEditing ? (
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold">Edit Workspace Profile</h2>
          {updateMutation.isError && (
            <p className="text-sm text-rose-600">{getErrorMessage(updateMutation.error)}</p>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="jobTitle">
              Job Title
            </label>
            <input
              id="jobTitle"
              {...form.register('jobTitle')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="department">
              Department
            </label>
            <input
              id="department"
              {...form.register('department')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="location">
              Location
            </label>
            <input
              id="location"
              {...form.register('location')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="bio">
              Bio
            </label>
            <textarea
              id="bio"
              rows={3}
              {...form.register('bio')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Status</p>
              <p className="mt-1 text-sm font-medium">{profile.status}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Workspace Roles</p>
              <p className="mt-1 text-sm">
                {profile.roles.length > 0
                  ? profile.roles.map((r) => r.roleName).join(', ')
                  : 'None'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Job Title</p>
              <p className="mt-1 text-sm">{profile.jobTitle ?? 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Department</p>
              <p className="mt-1 text-sm">{profile.department ?? 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Location</p>
              <p className="mt-1 text-sm">{profile.location ?? 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Joined</p>
              <p className="mt-1 text-sm">{new Date(profile.joinedAt).toLocaleDateString()}</p>
            </div>
          </div>
          {profile.bio && (
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Bio</p>
              <p className="mt-1 text-sm text-slate-700">{profile.bio}</p>
            </div>
          )}
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Groups ({profile.groups.length})</h2>
        {profile.groups.length === 0 ? (
          <p className="text-sm text-slate-500">No visible group memberships.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {profile.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${g.id}`)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:border-slate-400"
              >
                <span className="font-semibold text-slate-900">{g.name}</span>{' '}
                <span className="text-slate-500">
                  ({g.groupRole} · {g.visibility})
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">
          Responsibilities ({responsibilitiesQuery.data?.items.length ?? 0})
        </h2>
        {responsibilitiesQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading responsibilities...</p>
        ) : !responsibilitiesQuery.data || responsibilitiesQuery.data.items.length === 0 ? (
          <p className="text-sm text-slate-500">No active responsibilities assigned.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {responsibilitiesQuery.data.items.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/responsibilities/${r.responsibilityId}`)
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:border-slate-400"
              >
                <span className="font-semibold text-slate-900">{r.responsibilityName}</span>
                {r.isInCharge && (
                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">
                    In-Charge
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
