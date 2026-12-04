import { Building2, ChevronDown, LogOut, Menu, Moon, Settings, Sun } from 'lucide-react';
import { useLogoutMutation } from '../../features/auth/hooks';
import { useWorkspaceDetailQuery } from '../../features/workspace/hooks';
import { useAuthStore } from '../../stores/auth.store';
import { useThemeStore } from '../../stores/theme.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { DropdownMenu, DropdownMenuItem } from '../ui/DropdownMenu';
import { UserAvatar } from '../ui/UserAvatar';
import { NotificationPanel } from './NotificationPanel';

export interface TopbarProps {
  currentPath: string;
  workspaceId: string | null;
  onOpenMobileMenu: () => void;
  onNavigate: (path: string) => void;
}

function getRouteSectionTitle(path: string): string {
  if (path === '/' || path === '') return 'Home';
  if (path === '/workspaces') return 'Workspaces';
  if (path === '/workspaces/new') return 'Create Workspace';
  if (path === '/invitations/accept') return 'Invitations';
  if (path === '/account') return 'Account & Security';
  if (path === '/roles' || path.startsWith('/roles/')) return 'Roles & Permissions';
  if (path === '/permissions') return 'Permission Registry';
  if (path === '/access/assignments') return 'Role Assignments';
  if (path.includes('/people')) return 'People';
  if (path.includes('/groups')) return 'Groups';
  if (path.includes('/responsibilities')) return 'Responsibilities';
  if (path.includes('/members')) return 'Workspace Members';
  if (path.includes('/invitations')) return 'Workspace Invitations';
  if (path.includes('/settings')) return 'Workspace Settings';
  if (path.startsWith('/workspaces/')) return 'Workspace Overview';
  return 'BITone';
}

export function Topbar({
  currentPath,
  workspaceId,
  onOpenMobileMenu,
  onNavigate,
}: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const clearWorkspaceContext = useWorkspaceStore((s) => s.clearWorkspaceContext);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const detailQuery = useWorkspaceDetailQuery(workspaceId);
  const logoutMutation = useLogoutMutation();
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const workspaceName = detailQuery.data?.name ?? activeWorkspace?.name ?? null;
  const sectionTitle = getRouteSectionTitle(currentPath);

  const handleLogout = async () => {
    clearWorkspaceContext();
    await logoutMutation.mutateAsync();
    onNavigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileMenu}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden cursor-pointer"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          {workspaceName ? (
            <>
              <button
                type="button"
                onClick={() => workspaceId && onNavigate(`/workspaces/${workspaceId}`)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] truncate max-w-[180px] cursor-pointer"
              >
                <Building2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{workspaceName}</span>
              </button>
              <span className="hidden sm:inline text-[var(--text-muted)]">/</span>
            </>
          ) : null}
          <span className="font-semibold text-[var(--text-primary)] truncate">{sectionTitle}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <NotificationPanel onNavigate={onNavigate} />

        <button
          type="button"
          aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {user ? (
          <DropdownMenu
            trigger={
              <button
                type="button"
                aria-label="Account menu"
                className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <UserAvatar name={user.displayName} size="xs" />
                <span className="hidden md:block max-w-[130px] truncate text-xs font-medium text-[var(--text-primary)]">
                  {user.displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </button>
            }
          >
            <div className="border-b border-[var(--border-subtle)] px-2.5 py-2">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {user.displayName}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
            </div>
            <div className="pt-1 space-y-0.5">
              <DropdownMenuItem
                icon={<Settings className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('/account')}
              >
                Account &amp; Security
              </DropdownMenuItem>
              <DropdownMenuItem
                icon={<Building2 className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('/workspaces')}
              >
                All Workspaces
              </DropdownMenuItem>
              <DropdownMenuItem
                danger
                icon={<LogOut className="h-3.5 w-3.5" />}
                onClick={() => void handleLogout()}
              >
                Sign out
              </DropdownMenuItem>
            </div>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  );
}
