import { APP_NAME } from '@bitone/types';
import { cn } from '../../lib/utils';

export function BrandMark({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-sm font-bold text-white shadow-xs">
        B
      </div>
      {!collapsed ? (
        <div className="min-w-0">
          <span className="block text-sm font-bold tracking-tight text-[var(--text-primary)] leading-none">
            {APP_NAME}
          </span>
          <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] leading-none">
            Coordination
          </span>
        </div>
      ) : null}
    </div>
  );
}
