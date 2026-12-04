import { useEffect, useRef, useState } from 'react';
import { Bell, MailCheck } from 'lucide-react';
import { useMyInvitationsQuery } from '../../features/workspace/hooks';
import { Button } from '../ui/Button';

export function NotificationPanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const invitationsQuery = useMyInvitationsQuery();
  const pendingInvitations = invitationsQuery.data ?? [];
  const count = pendingInvitations.length;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={count > 0 ? `Notifications (${count} pending)` : 'Notifications'}
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {count > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-primary)] px-1 text-[10px] font-semibold text-white">
            {count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">Notifications</span>
            {count > 0 ? (
              <span className="text-[11px] font-medium text-[var(--brand-soft-fg)]">
                {count} pending
              </span>
            ) : null}
          </div>

          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {invitationsQuery.isLoading ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">Checking...</p>
            ) : count === 0 ? (
              <div className="py-6 text-center">
                <MailCheck className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
                <p className="mt-2 text-xs font-medium text-[var(--text-primary)]">
                  All caught up
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  No pending workspace invitations.
                </p>
              </div>
            ) : (
              pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-2.5"
                >
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Invitation to {inv.workspaceName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-2 w-full"
                    onClick={() => {
                      setOpen(false);
                      onNavigate('/invitations/accept');
                    }}
                  >
                    Review Invitation
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
