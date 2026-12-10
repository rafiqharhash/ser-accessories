export default function AdminDashboardLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-6xl animate-pulse space-y-8">
      <div className="space-y-2">
        <div className="h-3 w-28 bg-gold/25" />
        <div className="h-9 w-64 bg-cream/10" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-24 border border-gold/20 bg-charcoal" />
        ))}
      </div>
      <div className="h-64 border border-gold/20 bg-charcoal" />
    </div>
  );
}
