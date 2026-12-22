import type { ReactNode } from 'react';
import {
  Briefcase,
  Building2,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  FolderKanban,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useLogoutMutation } from '../../features/auth/hooks';
import { Can } from '../../features/rbac/components/Can';
import { WorkspaceSwitcher } from '../../features/workspace/components/WorkspaceSwitcher';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../stores/auth.store';
import { useThemeStore } from '../../stores/theme.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { UserAvatar } from '../ui/UserAvatar';
import { BrandMark } from './BrandMark';

interface NavItemProps {
  label: string;
  icon: ReactNode;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}

function NavItem({ label, icon, active, collapsed, onClick }: NavItemProps) {
  return (
    <button
      type="button"
      title={collapsed ? label : undefined}
      onClick={onClick}
      className={cn(
        'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer',
        collapsed && 'justify-center px-0',
        active
          ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-semibold'
          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
      )}
    >
      <span className="shrink-0">{icon}</span>
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </button>
  );
}

function SectionLabel({ label, collapsed }: { label: string; collapsed: boolean }) {
  if (collapsed) {
    return <div className="my-2 border-t border-[var(--border-subtle)]" />;
  }
  return (
    <p className="mt-4 mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
      {label}
    </p>
  );
}

export interface SidebarProps {
  currentPath: string;
  workspaceId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (path: string) => void;
}

export function Sidebar({
  currentPath,
  workspaceId,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onNavigate,
}: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const clearWorkspaceContext = useWorkspaceStore((s) => s.clearWorkspaceContext);
  const logoutMutation = useLogoutMutation();
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const handleNav = (path: string) => {
    onNavigate(path);
    onCloseMobile();
  };

  const handleLogout = async () => {
    clearWorkspaceContext();
    await logoutMutation.mutateAsync();
    onCloseMobile();
    onNavigate('/login');
  };

  const isWorkspaceOverview = workspaceId ? currentPath === `/workspaces/${workspaceId}` : false;
  const isPeople = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/people`)
    : false;
  const isGroups = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/groups`)
    : false;
  const isProjects = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/projects`)
    : false;
  const isTasks = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/tasks`)
    : false;
  const isCalendar = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/calendar`)
    : false;
  const isAvailability = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/availability`)
    : false;
  const isCommunication = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/communication`)
    : false;
  const isMilestones = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/milestones`)
    : false;
  const isResponsibilities = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/responsibilities`)
    : false;
  const isMembers = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/members`)
    : false;
  const isInvitations = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/invitations`)
    : false;
  const isSettings = workspaceId
    ? currentPath.startsWith(`/workspaces/${workspaceId}/settings`)
    : false;

  const sidebarContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)]">
        {/* Top Brand + Collapse/Close */}
        <div
          className={cn(
            'flex h-14 items-center border-b border-[var(--border-subtle)] px-3',
            isCompact ? 'justify-center' : 'justify-between',
          )}
        >
          <button
            type="button"
            onClick={() => handleNav(workspaceId ? `/workspaces/${workspaceId}` : '/')}
            className="text-left focus:outline-none cursor-pointer"
          >
            <BrandMark collapsed={isCompact} />
          </button>

          {isMobile ? (
            <button
              type="button"
              aria-label="Close navigation"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={onToggleCollapse}
              className={cn(
                'hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer',
                isCompact && 'ml-0',
              )}
            >
              {isCompact ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Workspace Switcher */}
        {!isCompact ? (
          <div className="border-b border-[var(--border-subtle)] p-3">
            <WorkspaceSwitcher onNavigate={handleNav} />
          </div>
        ) : null}

        {/* Navigation Sections */}
        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5"
        >
          {workspaceId ? (
            <>
              {!isCompact ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Workspace
                </p>
              ) : null}
              <NavItem
                label="Overview"
                icon={<LayoutDashboard className="h-4 w-4" />}
                active={isWorkspaceOverview}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}`)}
              />
              <NavItem
                label="People"
                icon={<Users className="h-4 w-4" />}
                active={isPeople}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/people`)}
              />
              <NavItem
                label="Groups"
                icon={<FolderKanban className="h-4 w-4" />}
                active={isGroups}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/groups`)}
              />
              <NavItem
                label="Projects"
                icon={<Layers className="h-4 w-4" />}
                active={isProjects}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/projects`)}
              />
              <NavItem
                label="My Tasks"
                icon={<CheckSquare className="h-4 w-4" />}
                active={isTasks}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/tasks`)}
              />
              <NavItem
                label="Milestones"
                icon={<Flag className="h-4 w-4" />}
                active={isMilestones}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/milestones`)}
              />
              <NavItem
                label="Calendar"
                icon={<CalendarIcon className="h-4 w-4" />}
                active={isCalendar}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/calendar`)}
              />
              <NavItem
                label="Availability"
                icon={<Clock className="h-4 w-4" />}
                active={isAvailability}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/availability/me`)}
              />
              <NavItem
                label="Communication"
                icon={<MessageSquare className="h-4 w-4" />}
                active={isCommunication}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/communication`)}
              />
              <NavItem
                label="Responsibilities"
                icon={<Briefcase className="h-4 w-4" />}
                active={isResponsibilities}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/responsibilities`)}
              />

              <SectionLabel label="Administration" collapsed={isCompact} />
              <NavItem
                label="Workspace Members"
                icon={<UserCheck className="h-4 w-4" />}
                active={isMembers}
                collapsed={isCompact}
                onClick={() => handleNav(`/workspaces/${workspaceId}/members`)}
              />
              <Can
                permission="workspace:manage_members"
                scopeType="workspace"
                scopeId={workspaceId}
              >
                <NavItem
                  label="Invitations"
                  icon={<Mail className="h-4 w-4" />}
                  active={isInvitations}
                  collapsed={isCompact}
                  onClick={() => handleNav(`/workspaces/${workspaceId}/invitations`)}
                />
              </Can>
              <Can permission="workspace:update" scopeType="workspace" scopeId={workspaceId}>
                <NavItem
                  label="Workspace Settings"
                  icon={<Settings className="h-4 w-4" />}
                  active={isSettings}
                  collapsed={isCompact}
                  onClick={() => handleNav(`/workspaces/${workspaceId}/settings`)}
                />
              </Can>
            </>
          ) : null}

          <SectionLabel label="Platform" collapsed={isCompact} />
          <NavItem
            label="All Workspaces"
            icon={<Building2 className="h-4 w-4" />}
            active={currentPath === '/workspaces' || currentPath === '/workspaces/new'}
            collapsed={isCompact}
            onClick={() => handleNav('/workspaces')}
          />
          <Can anyOf={['role:read', 'permission:read']}>
            <NavItem
              label="Roles & Permissions"
              icon={<ShieldCheck className="h-4 w-4" />}
              active={currentPath === '/roles' || currentPath.startsWith('/roles/')}
              collapsed={isCompact}
              onClick={() => handleNav('/roles')}
            />
          </Can>
          <Can permission="permission:read">
            <NavItem
              label="Permission Registry"
              icon={<KeyRound className="h-4 w-4" />}
              active={currentPath === '/permissions'}
              collapsed={isCompact}
              onClick={() => handleNav('/permissions')}
            />
          </Can>
          <Can permission="role:assign">
            <NavItem
              label="Role Assignments"
              icon={<UserCog className="h-4 w-4" />}
              active={currentPath === '/access/assignments'}
              collapsed={isCompact}
              onClick={() => handleNav('/access/assignments')}
            />
          </Can>
        </nav>

        {/* Bottom Section: Account, Theme, Logout */}
        <div className="border-t border-[var(--border-subtle)] p-2.5 space-y-1">
          <NavItem
            label="Account Settings"
            icon={
              user ? (
                <UserAvatar name={user.displayName} size="xs" />
              ) : (
                <UserCog className="h-4 w-4" />
              )
            }
            active={currentPath === '/account'}
            collapsed={isCompact}
            onClick={() => handleNav('/account')}
          />
          <NavItem
            label={resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            icon={
              resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />
            }
            active={false}
            collapsed={isCompact}
            onClick={toggleTheme}
          />
          <NavItem
            label={logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            icon={<LogOut className="h-4 w-4" />}
            active={false}
            collapsed={isCompact}
            onClick={() => void handleLogout()}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-[width] duration-200',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">{sidebarContent(true)}</aside>
        </div>
      ) : null}
    </>
  );
}
