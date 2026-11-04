export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block h-4 animate-pulse rounded bg-divider ${className}`} />;
}
