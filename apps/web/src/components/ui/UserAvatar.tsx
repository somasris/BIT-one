import { cn } from '../../lib/utils';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

const TONE_PALETTE = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function getToneIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % TONE_PALETTE.length;
}

export interface UserAvatarProps {
  name: string;
  size?: AvatarSize;
  className?: string;
}

export function UserAvatar({ name, size = 'md', className }: UserAvatarProps) {
  const initials = getInitials(name);
  const tone = TONE_PALETTE[getToneIndex(name)]!;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none ring-1 ring-inset ring-black/5 dark:ring-white/10',
        SIZE_MAP[size],
        tone,
        className,
      )}
    >
      {initials}
    </span>
  );
}

export interface UserAvatarGroupProps {
  users: ReadonlyArray<{ id?: string; name: string }>;
  max?: number;
  size?: AvatarSize;
}

export function UserAvatarGroup({ users, max = 4, size = 'sm' }: UserAvatarGroupProps) {
  const visible = users.slice(0, max);
  const overflow = users.length - visible.length;

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((u, idx) => (
        <UserAvatar
          key={u.id ?? `${u.name}-${idx}`}
          name={u.name}
          size={size}
          className="ring-2 ring-[var(--bg-surface)]"
        />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] font-medium text-[var(--text-secondary)] ring-2 ring-[var(--bg-surface)]',
            SIZE_MAP[size],
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
