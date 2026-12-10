export default function AdminDashboardLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-6xl animate-pulse space-y-8">
      <div className="space-y-2">
        <div className="h-3 w-28 bg-gold/25" />
        <div className="h-9 w-64 bg-espresso/5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-24 rounded-xl border border-espresso/12 bg-surface" />
        ))}
      </div>
      <div className="h-64 rounded-xl border border-espresso/12 bg-surface" />
    </div>
  );
}
