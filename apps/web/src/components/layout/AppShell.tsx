import { useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const SIDEBAR_COLLAPSED_KEY = 'bitone.sidebarCollapsed';

function readCollapsedState(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export interface AppShellProps {
  currentPath: string;
  workspaceId: string | null;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

export function AppShell({ currentPath, workspaceId, onNavigate, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsedState);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Sidebar
        currentPath={currentPath}
        workspaceId={workspaceId}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onNavigate={onNavigate}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          currentPath={currentPath}
          workspaceId={workspaceId}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={onNavigate}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
