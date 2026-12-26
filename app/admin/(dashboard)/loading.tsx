export default function LoadingDashboard() {
  return <div role="status" className="space-y-4">
    <p>Loading overview…</p>
    <div className="h-28 max-w-xl rounded-xl bg-stone-200 motion-safe:animate-pulse" aria-hidden />
  </div>;
}
