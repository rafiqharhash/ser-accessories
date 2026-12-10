export default function ProductLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-6xl animate-pulse px-6 py-10">
      <div className="mb-8 h-4 w-48 bg-espresso/5" />
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="aspect-square w-full rounded-xl border border-espresso/12 bg-surface" />
        <div className="space-y-6 py-4">
          <div className="h-10 w-3/4 bg-espresso/5" />
          <div className="h-7 w-32 bg-gold/20" />
          <div className="h-24 w-full bg-espresso/5" />
          <div className="h-12 w-full bg-gold/20" />
        </div>
      </div>
    </div>
  );
}
