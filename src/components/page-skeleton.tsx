export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="h-8 w-40 animate-pulse overflow-hidden rounded-xl bg-muted" />
      <div className="h-4 w-64 max-w-full animate-pulse overflow-hidden rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 animate-pulse overflow-hidden rounded-2xl bg-muted" />
        <div className="h-20 animate-pulse overflow-hidden rounded-2xl bg-muted" />
      </div>
      <div className="h-16 animate-pulse overflow-hidden rounded-2xl bg-muted" />
      <div className="h-16 animate-pulse overflow-hidden rounded-2xl bg-muted" />
      <div className="h-16 animate-pulse overflow-hidden rounded-2xl bg-muted" />
    </div>
  );
}
