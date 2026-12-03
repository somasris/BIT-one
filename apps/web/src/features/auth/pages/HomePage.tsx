import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';
import { useAuthStore } from '../../../stores/auth.store';
import { useWorkspaceStore } from '../../../stores/workspace.store';
import { Can } from '../../rbac/components/Can';
import { useEffectivePermissionsQuery } from '../../rbac/hooks';
import { WorkspaceSwitcher } from '../../workspace/components/WorkspaceSwitcher';
import { useLogoutMutation } from '../hooks';

export interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const user = useAuthStore((s) => s.user);
  const clearWorkspaceContext = useWorkspaceStore((s) => s.clearWorkspaceContext);
  const logoutMutation = useLogoutMutation();
  const effectiveQuery = useEffectivePermissionsQuery();

  const handleLogout = async () => {
    clearWorkspaceContext();
    await logoutMutation.mutateAsync();
    onNavigate('/login');
  };

  const permissionCount = effectiveQuery.data?.permissions.length ?? 0;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {INITIAL_WORKSPACE_NAME}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{APP_NAME}</h1>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            Authenticated
          </span>
        </div>

        <p className="mt-4 text-sm text-slate-700">
          Signed in as <span className="font-semibold">{user?.displayName}</span> ({user?.email}).
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {effectiveQuery.isError ? (
            <span className="text-rose-600">Unable to load permissions.</span>
          ) : (
            <>
              Active platform permissions: <span className="font-semibold">{permissionCount}</span>.
            </>
          )}
        </p>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-xs font-medium text-slate-600">Active Workspace</span>
          <WorkspaceSwitcher onNavigate={onNavigate} />
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/workspaces')}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Workspaces
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/account')}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Account &amp; Sessions
          </button>
          <Can anyOf={['role:read', 'permission:read']}>
            <button
              type="button"
              onClick={() => onNavigate('/roles')}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Roles &amp; Permissions
            </button>
          </Can>
          <Can permission="permission:read">
            <button
              type="button"
              onClick={() => onNavigate('/permissions')}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Permission Registry
            </button>
          </Can>
          <Can permission="role:assign">
            <button
              type="button"
              onClick={() => onNavigate('/access/assignments')}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Role Assignments
            </button>
          </Can>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>
    </main>
  );
}
