import type { ReactNode } from 'react';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';
import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '../../../stores/theme.store';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg-app)] px-4 py-10 text-[var(--text-primary)]">
      <button
        type="button"
        aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        onClick={toggleTheme}
        className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-xs transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-white shadow-xs">
            B
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase leading-none">
              {INITIAL_WORKSPACE_NAME}
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--text-primary)] leading-none">
              {APP_NAME}
            </h1>
          </div>
        </div>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
        </div>

        <div className="mt-5">{children}</div>
      </div>

      <p className="mt-6 text-xs text-[var(--text-muted)]">
        BITone — The People &amp; Work Coordination Platform
      </p>
    </main>
  );
}
