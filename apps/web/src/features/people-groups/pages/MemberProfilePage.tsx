import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { updateMemberProfileSchema, type UpdateMemberProfileInput } from '@bitone/shared';
import { Briefcase, Building2, Calendar, CheckSquare, FolderKanban, Layers, MapPin, Pencil } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  StatusBadge,
  Textarea,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { useHasPermission } from '../../rbac/hooks';
import { useMemberProjectsQuery } from '../../projects/hooks';
import { useMemberResponsibilitiesQuery } from '../../responsibilities/hooks';
import { useMemberTasksQuery } from '../../tasks/hooks';
import { TASK_STATUS_LABEL, TASK_STATUS_VARIANT } from '../../tasks/task-ui';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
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

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const profileQuery = usePersonProfileQuery(workspaceId, membershipId);
  const memberProjectsQuery = useMemberProjectsQuery(workspaceId, membershipId);
  const responsibilitiesQuery = useMemberResponsibilitiesQuery(workspaceId, membershipId);
  const memberTasksQuery = useMemberTasksQuery(workspaceId, membershipId);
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
    return <LoadingState label="Loading member profile..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Unable to load member profile"
        message={
          profileQuery.isError
            ? getErrorMessage(profileQuery.error)
            : 'Member not found or access denied.'
        }
        onRetry={() => onNavigate(`/workspaces/${workspaceId}/people`)}
      />
    );
  }

  const profile = profileQuery.data;
  const isSelf = profile.userId === currentUser?.id;
  const canEdit = isSelf || canUpdateAny || canManageMembers;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  const onSubmit = form.handleSubmit(async (values) => {
    await updateMutation.mutateAsync(values);
    setIsEditing(false);
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={profile.displayName}
        description={profile.email}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'People', onClick: () => onNavigate(`/workspaces/${workspaceId}/people`) },
          { label: profile.displayName },
        ]}
        badges={<StatusBadge status={profile.status} />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/people/${membershipId}/availability`)
              }
            >
              Availability
            </Button>
            {canEdit && !isEditing ? (
              <Button
                size="sm"
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => setIsEditing(true)}
              >
                Edit Profile
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Profile Header Card */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <UserAvatar name={profile.displayName} size="xl" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {profile.roles.length > 0 ? (
                  profile.roles.map((r) => (
                    <Badge key={r.assignmentId} variant="brand">
                      {r.roleName}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="neutral">Workspace Member</Badge>
                )}
              </div>
              <div className="grid gap-2 text-xs text-[var(--text-secondary)] sm:grid-cols-2 lg:grid-cols-4 pt-1">
                <div className="flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{profile.jobTitle ?? 'No job title'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{profile.department ?? 'No department'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{profile.location ?? 'No location'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>Joined {new Date(profile.joinedAt).toLocaleDateString()}</span>
                </div>
              </div>
              {profile.bio ? (
                <p className="pt-1 text-sm text-[var(--text-secondary)]">{profile.bio}</p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {isEditing ? (
        <FormSection
          title="Edit Workspace Profile"
          description="Update job title, department, location, and bio."
        >
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
            {updateMutation.isError && (
              <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
                {getErrorMessage(updateMutation.error)}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="jobTitle">Job Title</FieldLabel>
                <Input id="jobTitle" {...form.register('jobTitle')} className="mt-1.5" />
              </div>
              <div>
                <FieldLabel htmlFor="department">Department</FieldLabel>
                <Input id="department" {...form.register('department')} className="mt-1.5" />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="location">Location</FieldLabel>
              <Input id="location" {...form.register('location')} className="mt-1.5" />
            </div>

            <div>
              <FieldLabel htmlFor="bio">Bio</FieldLabel>
              <Textarea id="bio" rows={3} {...form.register('bio')} className="mt-1.5" />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </FormSection>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[var(--text-muted)]" />
              Groups ({profile.groups.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profile.groups.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No visible group memberships.</p>
            ) : (
              <div className="space-y-2">
                {profile.groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${g.id}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {g.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={g.groupRole} />
                      <StatusBadge status={g.visibility} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--text-muted)]" />
              Projects ({memberProjectsQuery.data?.items.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {memberProjectsQuery.isLoading ? (
              <p className="text-xs text-[var(--text-muted)]">Loading projects...</p>
            ) : !memberProjectsQuery.data || memberProjectsQuery.data.items.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No active projects.</p>
            ) : (
              <div className="space-y-2">
                {memberProjectsQuery.data.items.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${p.id}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {p.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={p.status} />
                      <StatusBadge status={p.visibility} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[var(--text-muted)]" />
              Responsibilities ({responsibilitiesQuery.data?.items.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {responsibilitiesQuery.isLoading ? (
              <p className="text-xs text-[var(--text-muted)]">Loading responsibilities...</p>
            ) : !responsibilitiesQuery.data || responsibilitiesQuery.data.items.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No active responsibilities assigned.
              </p>
            ) : (
              <div className="space-y-2">
                {responsibilitiesQuery.data.items.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/workspaces/${workspaceId}/responsibilities/${r.responsibilityId}`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {r.responsibilityName}
                    </span>
                    {r.isInCharge ? <Badge variant="info">In-Charge</Badge> : null}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-[var(--text-muted)]" />
            Assigned Tasks ({memberTasksQuery.data?.items.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {memberTasksQuery.isLoading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading assigned tasks...</p>
          ) : !memberTasksQuery.data || memberTasksQuery.data.items.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No active tasks assigned.</p>
          ) : (
            <div className="space-y-2">
              {memberTasksQuery.data.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${t.id}`)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {t.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {t.project.name}
                      {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                    </p>
                  </div>
                  <Badge variant={TASK_STATUS_VARIANT[t.status] ?? 'neutral'}>
                    {TASK_STATUS_LABEL[t.status] ?? t.status}
                  </Badge>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
