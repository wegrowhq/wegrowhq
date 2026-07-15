export function AuthDivider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-[var(--border)]" />
      <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        or
      </span>
      <div className="h-px flex-1 bg-[var(--border)]" />
    </div>
  );
}
