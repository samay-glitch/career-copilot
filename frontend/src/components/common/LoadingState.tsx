import { cn } from '@/utils/cn';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-[var(--bg-subtle)]',
        className,
      )}
      aria-hidden="true"
    />
  );
}

interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({ label = 'Loading...', className }: LoadingStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-12 text-[var(--text-muted)]',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span
        className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border-default)] border-t-blue-600"
        aria-hidden="true"
      />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}
